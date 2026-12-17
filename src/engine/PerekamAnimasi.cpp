#include "PerekamAnimasi.h"
#include <algorithm>

namespace {
std::vector<FrameWindowItem> buatWindowSekitar(
    const std::vector<Reservasi>& data,
    int pusatIndeks
) {
    std::vector<FrameWindowItem> win;
    int n = static_cast<int>(data.size());
    if (n == 0) {
        return win;
    }
    int awal = std::max(0, pusatIndeks - 2);
    int akhir = std::min(n - 1, awal + 4);
    awal = std::max(0, akhir - 4);
    for (int i = awal; i <= akhir; i++) {
        FrameWindowItem item;
        item.index = i;
        item.idBaris = data[i].idBaris;
        item.country = data[i].country;
        item.year = data[i].tahun;
        item.month = data[i].bulan;
        item.hotel = data[i].hotel;
        win.push_back(std::move(item));
    }
    return win;
}

void rekamBinaryRekursif(
    const std::vector<Reservasi>& dataTerurut,
    const std::string& target,
    int low,
    int high,
    int depth,
    int& stepCounter,
    TraceBinary& trace
) {
    if (low > high) {
        FrameBinary f;
        f.step = stepCounter;
        f.depth = depth;
        f.low = low;
        f.mid = -1;
        f.high = high;
        f.midCountry = "-";
        f.decision = "NOT_FOUND";
        f.idBaris = 0;
        f.hotel = "-";
        f.year = 0;
        f.month = "-";
        trace.frames.push_back(std::move(f));
        return;
    }

    int mid = (low + high) / 2;
    stepCounter++;

    FrameBinary f;
    f.step = stepCounter;
    f.depth = depth;
    f.low = low;
    f.mid = mid;
    f.high = high;
    f.midCountry = dataTerurut[mid].country;
    f.idBaris = dataTerurut[mid].idBaris;
    f.hotel = dataTerurut[mid].hotel;
    f.year = dataTerurut[mid].tahun;
    f.month = dataTerurut[mid].bulan;

    if (dataTerurut[mid].country == target) {
        f.decision = "MATCH";
        trace.frames.push_back(std::move(f));
        trace.found = true;
        trace.foundIndex = mid;
        return;
    } else if (target < dataTerurut[mid].country) {
        f.decision = "LEFT";
        trace.frames.push_back(std::move(f));
        rekamBinaryRekursif(dataTerurut, target, low, mid - 1, depth + 1, stepCounter, trace);
    } else {
        f.decision = "RIGHT";
        trace.frames.push_back(std::move(f));
        rekamBinaryRekursif(dataTerurut, target, mid + 1, high, depth + 1, stepCounter, trace);
    }
}
} // namespace

TraceLinear PerekamAnimasi::rekamLangkahLinear(
    const std::vector<Reservasi>& dataAsli,
    const std::string& target,
    int maxFrames
) {
    TraceLinear trace;
    trace.totalSteps = 0;
    trace.found = false;
    trace.foundIndex = -1;

    int n = static_cast<int>(dataAsli.size());
    if (n == 0) {
        return trace;
    }

    int stopIdx = n - 1;
    for (int i = 0; i < n; i++) {
        trace.totalSteps++;
        if (dataAsli[i].country == target) {
            trace.found = true;
            trace.foundIndex = i;
            stopIdx = i;
            break;
        }
    }

    int totalLangkah = trace.totalSteps;
    int stride = 1;
    if (totalLangkah > maxFrames) {
        stride = std::max(1, totalLangkah / (maxFrames - 4));
    }

    int lastCaptured = -1;
    for (int i = 0; i <= stopIdx; i++) {
        bool isInitial = (i < 3);
        bool isLast = (i == stopIdx);
        bool isStride = (i % stride == 0);
        if (isInitial || isLast || isStride) {
            if (i != lastCaptured) {
                FrameLinear f;
                f.step = i + 1;
                f.index = i;
                f.country = dataAsli[i].country;
                f.matched = (trace.found && i == stopIdx);
                f.window = buatWindowSekitar(dataAsli, i);
                trace.frames.push_back(std::move(f));
                lastCaptured = i;
            }
        }
    }

    return trace;
}

TraceBinary PerekamAnimasi::rekamLangkahBinary(
    const std::vector<Reservasi>& dataTerurut,
    const std::string& target
) {
    TraceBinary trace;
    trace.totalSteps = 0;
    trace.found = false;
    trace.foundIndex = -1;

    int n = static_cast<int>(dataTerurut.size());
    if (n == 0) {
        return trace;
    }

    int stepCounter = 0;
    rekamBinaryRekursif(dataTerurut, target, 0, n - 1, 1, stepCounter, trace);
    trace.totalSteps = stepCounter;
    return trace;
}
