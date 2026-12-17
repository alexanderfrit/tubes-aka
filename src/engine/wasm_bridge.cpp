#include <algorithm>
#include <chrono>
#include <cmath>
#include <emscripten/bind.h>
#include <iomanip>
#include <memory>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>

#include "../inti_algoritma/BinarySearch.h"
#include "../inti_algoritma/KontrakStrategi.h"
#include "../inti_algoritma/LinearSearch.h"
#include "../inti_algoritma/UrutkanData.h"
#include "PerekamAnimasi.h"

namespace {

constexpr int MAX_N_ALLOWED = 500000;
constexpr size_t MAX_SLICE_CACHE_ENTRIES = 8;

struct CountryCount {
    std::string code;
    int count;
};

struct SliceCache {
    int n;
    bool bootstrapped = false;
    std::vector<Reservasi> asli;
    std::vector<Reservasi> terurut;
    double sortTimeNs;
    std::vector<std::string> negaraUnik;
    std::string midPositionCountry;
    int midPositionStep;
};

std::string escapeJson(const std::string& input) {
    std::ostringstream oss;
    for (char c : input) {
        if (c == '"') {
            oss << "\\\"";
        } else if (c == '\\') {
            oss << "\\\\";
        } else if (c == '\b') {
            oss << "\\b";
        } else if (c == '\f') {
            oss << "\\f";
        } else if (c == '\n') {
            oss << "\\n";
        } else if (c == '\r') {
            oss << "\\r";
        } else if (c == '\t') {
            oss << "\\t";
        } else {
            oss << c;
        }
    }
    return oss.str();
}

std::vector<std::string> splitPipe(const std::string& line) {
    std::vector<std::string> parts;
    std::stringstream ss(line);
    std::string item;
    while (std::getline(ss, item, '|')) {
        parts.push_back(item);
    }
    if (!line.empty() && line.back() == '|') {
        parts.push_back("");
    }
    return parts;
}

double ukurSortNanodetik(const std::vector<Reservasi>& sumber, int ulang) {
    double totalNs = 0.0;
    for (int i = 0; i < ulang; i++) {
        std::vector<Reservasi> salinan = sumber;
        auto t0 = std::chrono::steady_clock::now();
        urutkanBerdasarkanNegara(salinan);
        auto t1 = std::chrono::steady_clock::now();
        std::chrono::duration<double, std::nano> dt = t1 - t0;
        totalNs += dt.count();
    }
    return totalNs / static_cast<double>(ulang);
}

int tentukanPengulanganLinear(int n) {
    if (n <= 400) return 400;
    if (n <= 1000) return 150;
    if (n <= 5000) return 30;
    if (n <= 20000) return 8;
    if (n > 150000) return 1;
    return 3;
}

int tentukanPengulanganBinary(int n) {
    if (n <= 1000) return 4000;
    if (n <= 20000) return 2000;
    return 1000;
}

class WasmEngineState {
private:
    std::vector<Reservasi> fullData_;
    std::vector<CountryCount> sortedCountries_;
    std::unordered_map<int, SliceCache> cache_;
    std::vector<int> cacheOrder_;

    LinearSearch linearStrategy_;
    BinarySearch binaryStrategy_;

    void touchCacheOrder(int n) {
        auto it = std::find(cacheOrder_.begin(), cacheOrder_.end(), n);
        if (it != cacheOrder_.end()) {
            cacheOrder_.erase(it);
        }
        cacheOrder_.push_back(n);
    }

    void evictIfNeeded() {
        int baseRows = totalRows();
        while (cache_.size() >= MAX_SLICE_CACHE_ENTRIES && !cacheOrder_.empty()) {
            auto victimIt = cacheOrder_.end();
            for (auto it = cacheOrder_.begin(); it != cacheOrder_.end(); ++it) {
                if (*it != 1000 && *it != baseRows) {
                    victimIt = it;
                    break;
                }
            }
            if (victimIt == cacheOrder_.end()) {
                victimIt = cacheOrder_.begin();
            }
            int victimN = *victimIt;
            cacheOrder_.erase(victimIt);
            cache_.erase(victimN);
        }
    }

public:
    bool loadCompactTsv(const std::string& tsv) {
        fullData_.clear();
        sortedCountries_.clear();
        cache_.clear();
        cacheOrder_.clear();
        fullData_.reserve(120000);

        size_t pos = 0;
        size_t len = tsv.size();
        int rowNo = 0;

        while (pos < len) {
            size_t nl = tsv.find('\n', pos);
            if (nl == std::string::npos) nl = len;
            size_t lineEnd = nl;
            if (lineEnd > pos && tsv[lineEnd - 1] == '\r') {
                lineEnd--;
            }

            if (lineEnd > pos) {
                rowNo++;
                Reservasi r;
                r.idBaris = rowNo;
                r.tahun = 0;

                size_t colStart = pos;
                int colIdx = 0;
                while (colStart <= lineEnd) {
                    size_t tab = tsv.find('\t', colStart);
                    if (tab == std::string::npos || tab > lineEnd) {
                        tab = lineEnd;
                    }
                    std::string val = tsv.substr(colStart, tab - colStart);
                    if (colIdx == 0) {
                        r.hotel = std::move(val);
                    } else if (colIdx == 1) {
                        try {
                            r.tahun = std::stoi(val);
                        } catch (...) {
                            r.tahun = 0;
                        }
                    } else if (colIdx == 2) {
                        r.bulan = std::move(val);
                    } else if (colIdx == 3) {
                        r.country = std::move(val);
                    } else if (colIdx == 4) {
                        r.tarif = std::move(val);
                    } else if (colIdx == 5) {
                        r.status = std::move(val);
                    }
                    colIdx++;
                    if (tab == lineEnd) break;
                    colStart = tab + 1;
                }
                fullData_.push_back(std::move(r));
            }
            pos = nl + 1;
        }

        if (fullData_.empty()) {
            return false;
        }

        std::unordered_map<std::string, int> counts;
        for (const auto& r : fullData_) {
            counts[r.country]++;
        }
        sortedCountries_.reserve(counts.size());
        for (const auto& kv : counts) {
            sortedCountries_.push_back(CountryCount{kv.first, kv.second});
        }
        std::sort(
            sortedCountries_.begin(),
            sortedCountries_.end(),
            [](const CountryCount& a, const CountryCount& b) {
                if (a.count != b.count) return a.count > b.count;
                return a.code < b.code;
            }
        );
        return true;
    }

    int totalRows() const {
        return static_cast<int>(fullData_.size());
    }

    const SliceCache& getSlice(int nRequested) {
        int baseCount = totalRows();
        int n = std::max(1, std::min(nRequested, MAX_N_ALLOWED));

        auto it = cache_.find(n);
        if (it != cache_.end()) {
            touchCacheOrder(n);
            return it->second;
        }

        SliceCache sc;
        sc.n = n;
        if (n <= baseCount) {
            sc.asli.assign(fullData_.begin(), fullData_.begin() + n);
            sc.bootstrapped = false;
        } else {
            sc.asli.reserve(n);
            for (int i = 0; i < n; i++) {
                Reservasi copy = fullData_[i % baseCount];
                copy.idBaris = i + 1;
                sc.asli.push_back(std::move(copy));
            }
            sc.bootstrapped = true;
        }

        int sortReps = (n <= 1000) ? 5 : ((n <= 20000) ? 2 : 1);
        sc.sortTimeNs = ukurSortNanodetik(sc.asli, sortReps);
        sc.terurut = sc.asli;
        urutkanBerdasarkanNegara(sc.terurut);

        std::unordered_map<std::string, int> firstIndex;
        for (int i = 0; i < n; i++) {
            const std::string& c = sc.asli[i].country;
            if (firstIndex.find(c) == firstIndex.end()) {
                firstIndex[c] = i;
                sc.negaraUnik.push_back(c);
            }
        }

        int bestDist = n + 1;
        sc.midPositionCountry = sc.asli[0].country;
        sc.midPositionStep = 1;
        int half = n / 2;
        for (const auto& kv : firstIndex) {
            int dist = std::abs(kv.second - half);
            if (dist < bestDist) {
                bestDist = dist;
                sc.midPositionCountry = kv.first;
                sc.midPositionStep = kv.second + 1;
            }
        }

        evictIfNeeded();
        auto inserted = cache_.emplace(n, std::move(sc));
        touchCacheOrder(n);
        return inserted.first->second;
    }

    std::string handleInfo() {
        const SliceCache& fullSlice = getSlice(totalRows());
        std::ostringstream oss;
        oss << std::fixed << std::setprecision(2);
        oss << "{\"ok\":true,\"cmd\":\"INFO\","
            << "\"total_rows\":" << totalRows() << ","
            << "\"unique_countries\":" << sortedCountries_.size() << ","
            << "\"sort_full_ns\":" << fullSlice.sortTimeNs << ","
            << "\"top_countries\":[";

        int topLimit = std::min(20, static_cast<int>(sortedCountries_.size()));
        for (int i = 0; i < topLimit; i++) {
            if (i > 0) oss << ",";
            oss << "{\"code\":\"" << escapeJson(sortedCountries_[i].code)
                << "\",\"count\":" << sortedCountries_[i].count << "}";
        }
        oss << "],\"rare_countries\":[";

        int totalC = static_cast<int>(sortedCountries_.size());
        int rareStart = std::max(0, totalC - 5);
        for (int i = rareStart; i < totalC; i++) {
            if (i > rareStart) oss << ",";
            oss << "{\"code\":\"" << escapeJson(sortedCountries_[i].code)
                << "\",\"count\":" << sortedCountries_[i].count << "}";
        }
        oss << "]}";
        return oss.str();
    }

    void appendReservasiJson(std::ostringstream& oss, const Reservasi& r) {
        oss << "{\"id_baris\":" << r.idBaris
            << ",\"hotel\":\"" << escapeJson(r.hotel) << "\""
            << ",\"year\":" << r.tahun
            << ",\"month\":\"" << escapeJson(r.bulan) << "\""
            << ",\"country\":\"" << escapeJson(r.country) << "\""
            << ",\"adr\":\"" << escapeJson(r.tarif) << "\""
            << ",\"status\":\"" << escapeJson(r.status) << "\"}";
    }

    void appendSearchResultJson(
        std::ostringstream& oss,
        const std::string& algoName,
        const HasilCari& h,
        double avgNs,
        const std::vector<Reservasi>& source
    ) {
        oss << "{\"algorithm\":\"" << escapeJson(algoName) << "\""
            << ",\"found\":" << (h.ketemu ? "true" : "false")
            << ",\"index\":" << h.indeks
            << ",\"steps\":" << h.langkah
            << ",\"time_ns\":" << avgNs;
        if (h.ketemu && h.indeks >= 0 &&
            h.indeks < static_cast<int>(source.size())) {
            oss << ",\"sample_row\":";
            appendReservasiJson(oss, source[h.indeks]);
        } else {
            oss << ",\"sample_row\":null";
        }
        oss << "}";
    }

    std::string handleSearch(
        const std::string& target,
        int nReq,
        const std::string& mode
    ) {
        const SliceCache& sc = getSlice(nReq);
        MesinCari mesin(&linearStrategy_);

        bool runLinear = (mode == "linear" || mode == "both");
        bool runBinary = (mode == "binary" || mode == "both");

        HasilCari hLin;
        double linNs = 0.0;
        if (runLinear) {
            mesin.gantiStrategi(&linearStrategy_);
            hLin = mesin.cariSekali(sc.asli, target);
            linNs = mesin.ukurRataRataNs(
                sc.asli, target, tentukanPengulanganLinear(sc.n)
            );
        }

        HasilCari hBin;
        double binNs = 0.0;
        if (runBinary) {
            mesin.gantiStrategi(&binaryStrategy_);
            hBin = mesin.cariSekali(sc.terurut, target);
            binNs = mesin.ukurRataRataNs(
                sc.terurut, target, tentukanPengulanganBinary(sc.n)
            );
        }

        int totalMatches = 0;
        std::vector<Reservasi> sampleMatches;
        for (const auto& r : sc.asli) {
            if (r.country == target) {
                totalMatches++;
                if (static_cast<int>(sampleMatches.size()) < 50) {
                    sampleMatches.push_back(r);
                }
            }
        }

        TraceLinear traceLin = PerekamAnimasi::rekamLangkahLinear(sc.asli, target, 64);
        TraceBinary traceBin = PerekamAnimasi::rekamLangkahBinary(sc.terurut, target);

        std::ostringstream oss;
        oss << std::fixed << std::setprecision(2);
        oss << "{\"ok\":true,\"cmd\":\"SEARCH\""
            << ",\"target\":\"" << escapeJson(target) << "\""
            << ",\"n\":" << sc.n
            << ",\"bootstrapped\":" << (sc.bootstrapped ? "true" : "false")
            << ",\"dataset_rows\":" << totalRows()
            << ",\"mode\":\"" << escapeJson(mode) << "\""
            << ",\"sort_time_ns\":" << sc.sortTimeNs
            << ",\"total_matches\":" << totalMatches
            << ",\"matches\":[";
        for (size_t i = 0; i < sampleMatches.size(); i++) {
            if (i > 0) oss << ",";
            appendReservasiJson(oss, sampleMatches[i]);
        }
        oss << "]";

        if (runLinear) {
            oss << ",\"linear\":";
            appendSearchResultJson(oss, "Linear Search (Iteratif)", hLin, linNs, sc.asli);
        } else {
            oss << ",\"linear\":null";
        }

        if (runBinary) {
            oss << ",\"binary\":";
            appendSearchResultJson(oss, "Binary Search (Rekursif)", hBin, binNs, sc.terurut);
        } else {
            oss << ",\"binary\":null";
        }

        oss << ",\"linear_trace\":{\"total_steps\":" << traceLin.totalSteps
            << ",\"found\":" << (traceLin.found ? "true" : "false")
            << ",\"found_index\":" << traceLin.foundIndex
            << ",\"frames\":[";
        for (size_t i = 0; i < traceLin.frames.size(); i++) {
            const auto& f = traceLin.frames[i];
            if (i > 0) oss << ",";
            oss << "{\"step\":" << f.step
                << ",\"index\":" << f.index
                << ",\"country\":\"" << escapeJson(f.country) << "\""
                << ",\"matched\":" << (f.matched ? "true" : "false")
                << ",\"window\":[";
            for (size_t w = 0; w < f.window.size(); w++) {
                const auto& item = f.window[w];
                if (w > 0) oss << ",";
                oss << "{\"index\":" << item.index
                    << ",\"id_baris\":" << item.idBaris
                    << ",\"country\":\"" << escapeJson(item.country) << "\""
                    << ",\"year\":" << item.year
                    << ",\"month\":\"" << escapeJson(item.month) << "\""
                    << ",\"hotel\":\"" << escapeJson(item.hotel) << "\"}";
            }
            oss << "]}";
        }
        oss << "]}";

        oss << ",\"binary_trace\":{\"total_steps\":" << traceBin.totalSteps
            << ",\"found\":" << (traceBin.found ? "true" : "false")
            << ",\"found_index\":" << traceBin.foundIndex
            << ",\"frames\":[";
        for (size_t i = 0; i < traceBin.frames.size(); i++) {
            const auto& f = traceBin.frames[i];
            if (i > 0) oss << ",";
            oss << "{\"step\":" << f.step
                << ",\"depth\":" << f.depth
                << ",\"low\":" << f.low
                << ",\"mid\":" << f.mid
                << ",\"high\":" << f.high
                << ",\"mid_country\":\"" << escapeJson(f.midCountry) << "\""
                << ",\"decision\":\"" << escapeJson(f.decision) << "\""
                << ",\"id_baris\":" << f.idBaris
                << ",\"hotel\":\"" << escapeJson(f.hotel) << "\""
                << ",\"year\":" << f.year
                << ",\"month\":\"" << escapeJson(f.month) << "\"}";
        }
        oss << "]}}";
        return oss.str();
    }

    std::string buildBenchmarkResponse(
        const std::string& presetLabel,
        const std::vector<int>& sizes
    ) {
        MesinCari mesin(&linearStrategy_);
        std::ostringstream oss;
        oss << std::fixed << std::setprecision(2);
        oss << "{\"ok\":true,\"cmd\":\"BENCHMARK\",\"preset\":\"" << escapeJson(presetLabel) << "\",\"rows\":[";

        for (size_t idx = 0; idx < sizes.size(); idx++) {
            const SliceCache& sc = getSlice(sizes[idx]);
            int n = sc.n;

            std::string bestLinTarget = sc.asli[0].country;
            std::string bestBinTarget = sc.terurut[(n - 1) / 2].country;

            mesin.gantiStrategi(&linearStrategy_);
            HasilCari hBestLin = mesin.cariSekali(sc.asli, bestLinTarget);
            double bestLinNs = mesin.ukurRataRataNs(sc.asli, bestLinTarget, 2000);

            mesin.gantiStrategi(&binaryStrategy_);
            HasilCari hBestBin = mesin.cariSekali(sc.terurut, bestBinTarget);
            double bestBinNs = mesin.ukurRataRataNs(sc.terurut, bestBinTarget, 2000);

            int linRepsAvg = (n <= 1000) ? 40 : ((n <= 20000) ? 4 : 1);
            int binRepsAvg = (n <= 1000) ? 600 : ((n <= 150000) ? 300 : 200);

            double sumLinSteps = 0.0;
            double sumLinNs = 0.0;
            double sumBinSteps = 0.0;
            double sumBinNs = 0.0;
            int uniqCount = static_cast<int>(sc.negaraUnik.size());

            mesin.gantiStrategi(&linearStrategy_);
            for (const std::string& code : sc.negaraUnik) {
                HasilCari h = mesin.cariSekali(sc.asli, code);
                sumLinSteps += static_cast<double>(h.langkah);
                sumLinNs += mesin.ukurRataRataNs(sc.asli, code, linRepsAvg);
            }

            mesin.gantiStrategi(&binaryStrategy_);
            for (const std::string& code : sc.negaraUnik) {
                HasilCari h = mesin.cariSekali(sc.terurut, code);
                sumBinSteps += static_cast<double>(h.langkah);
                sumBinNs += mesin.ukurRataRataNs(sc.terurut, code, binRepsAvg);
            }

            double avgLinSteps = sumLinSteps / static_cast<double>(uniqCount);
            double avgLinNs = sumLinNs / static_cast<double>(uniqCount);
            double avgBinSteps = sumBinSteps / static_cast<double>(uniqCount);
            double avgBinNs = sumBinNs / static_cast<double>(uniqCount);

            std::string worstTarget = "ZZZ";
            mesin.gantiStrategi(&linearStrategy_);
            HasilCari hWorstLin = mesin.cariSekali(sc.asli, worstTarget);
            double worstLinNs = mesin.ukurRataRataNs(
                sc.asli, worstTarget, tentukanPengulanganLinear(n)
            );

            mesin.gantiStrategi(&binaryStrategy_);
            HasilCari hWorstBin = mesin.cariSekali(sc.terurut, worstTarget);
            double worstBinNs = mesin.ukurRataRataNs(
                sc.terurut, worstTarget, tentukanPengulanganBinary(n)
            );

            double kStarAvg = -1.0;
            if (avgLinNs > avgBinNs) {
                kStarAvg = sc.sortTimeNs / (avgLinNs - avgBinNs);
            }
            double kStarWorst = -1.0;
            if (worstLinNs > worstBinNs) {
                kStarWorst = sc.sortTimeNs / (worstLinNs - worstBinNs);
            }

            if (idx > 0) oss << ",";
            oss << "{\"n\":" << n
                << ",\"bootstrapped\":" << (sc.bootstrapped ? "true" : "false")
                << ",\"dataset_rows\":" << totalRows()
                << ",\"unique_countries\":" << uniqCount
                << ",\"sort_time_ns\":" << sc.sortTimeNs
                << ",\"best_lin_target\":\"" << escapeJson(bestLinTarget) << "\""
                << ",\"best_bin_target\":\"" << escapeJson(bestBinTarget) << "\""
                << ",\"avg_mid_example\":\"" << escapeJson(sc.midPositionCountry) << "\""
                << ",\"avg_mid_step\":" << sc.midPositionStep
                << ",\"best\":{"
                << "\"lin_steps\":" << hBestLin.langkah
                << ",\"lin_ns\":" << bestLinNs
                << ",\"bin_steps\":" << hBestBin.langkah
                << ",\"bin_ns\":" << bestBinNs << "}"
                << ",\"average\":{"
                << "\"lin_steps\":" << avgLinSteps
                << ",\"lin_ns\":" << avgLinNs
                << ",\"bin_steps\":" << avgBinSteps
                << ",\"bin_ns\":" << avgBinNs << "}"
                << ",\"worst\":{"
                << "\"lin_steps\":" << hWorstLin.langkah
                << ",\"lin_ns\":" << worstLinNs
                << ",\"bin_steps\":" << hWorstBin.langkah
                << ",\"bin_ns\":" << worstBinNs << "}"
                << ",\"k_star_avg\":" << kStarAvg
                << ",\"k_star_worst\":" << kStarWorst
                << "}";
        }

        oss << "]}";
        return oss.str();
    }

    std::string handleBenchmark(const std::string& preset) {
        std::vector<int> sizes;
        if (preset == "full") {
            sizes = {100, 500, 1000, 5000, 20000, 50000, totalRows()};
        } else {
            sizes = {100, 200, 400, 600, 800, 1000};
        }
        return buildBenchmarkResponse(preset, sizes);
    }

    std::string handleBenchmarkCustom(const std::string& csvSizes) {
        std::vector<int> sizes;
        std::stringstream ss(csvSizes);
        std::string token;
        while (std::getline(ss, token, ',')) {
            if (token.empty()) continue;
            try {
                int val = std::stoi(token);
                int clamped = std::max(1, std::min(val, MAX_N_ALLOWED));
                sizes.push_back(clamped);
            } catch (...) {
                // abaikan token non-numerik
            }
        }
        if (sizes.empty()) {
            sizes.push_back(1000);
        }
        std::sort(sizes.begin(), sizes.end());
        sizes.erase(std::unique(sizes.begin(), sizes.end()), sizes.end());
        if (sizes.size() > 15) {
            sizes.resize(15);
        }
        return buildBenchmarkResponse("custom", sizes);
    }
};

std::unique_ptr<WasmEngineState> g_engine;

bool initEngine(const std::string& compactTsv) {
    auto next = std::make_unique<WasmEngineState>();
    if (!next->loadCompactTsv(compactTsv)) {
        return false;
    }
    g_engine = std::move(next);
    return true;
}

std::string execCommand(const std::string& cmdLine) {
    if (!g_engine) {
        return "{\"ok\":false,\"error\":\"Engine WASM belum diinisialisasi\"}";
    }
    std::string line = cmdLine;
    if (!line.empty() && line.back() == '\r') {
        line.pop_back();
    }
    if (line.empty()) {
        return "{\"ok\":false,\"error\":\"Perintah kosong\"}";
    }
    std::vector<std::string> parts = splitPipe(line);
    const std::string& cmd = parts[0];

    if (cmd == "INFO") {
        return g_engine->handleInfo();
    }
    if (cmd == "SEARCH") {
        std::string target = (parts.size() > 1) ? parts[1] : "BWA";
        int n = 1000;
        if (parts.size() > 2 && !parts[2].empty()) {
            try {
                n = std::stoi(parts[2]);
            } catch (...) {
                n = 1000;
            }
        }
        std::string mode = (parts.size() > 3 && !parts[3].empty()) ? parts[3] : "both";
        return g_engine->handleSearch(target, n, mode);
    }
    if (cmd == "BENCHMARK") {
        std::string preset = (parts.size() > 1 && !parts[1].empty()) ? parts[1] : "soal45";
        return g_engine->handleBenchmark(preset);
    }
    if (cmd == "BENCHMARK_CUSTOM") {
        std::string csv = (parts.size() > 1) ? parts[1] : "1000";
        return g_engine->handleBenchmarkCustom(csv);
    }
    return "{\"ok\":false,\"error\":\"Perintah tidak dikenal\"}";
}

} // namespace

EMSCRIPTEN_BINDINGS(hotel_engine) {
    emscripten::function("initEngine", &initEngine);
    emscripten::function("execCommand", &execCommand);
}
