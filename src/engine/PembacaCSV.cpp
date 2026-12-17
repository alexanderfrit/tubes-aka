#include "PembacaCSV.h"
#include <fstream>
#include <sstream>
#include <stdexcept>

namespace {
std::string bersihkanBaris(std::string baris) {
    if (!baris.empty() && baris.back() == '\r') {
        baris.pop_back();
    }
    return baris;
}
} // namespace

std::vector<Reservasi> PembacaCSV::muatDariFile(const std::string& jalurFile) {
    std::ifstream file(jalurFile);
    if (!file.is_open()) {
        throw std::runtime_error("Gagal membuka file dataset: " + jalurFile);
    }

    std::vector<Reservasi> daftar;
    daftar.reserve(120000);

    std::string baris;
    if (!std::getline(file, baris)) {
        return daftar;
    }

    int nomorBaris = 0;
    while (std::getline(file, baris)) {
        baris = bersihkanBaris(baris);
        if (baris.empty()) {
            continue;
        }
        nomorBaris++;

        std::stringstream ss(baris);
        std::string kolom;
        int indeksKolom = 0;

        Reservasi r;
        r.idBaris = nomorBaris;
        r.tahun = 0;

        while (std::getline(ss, kolom, ',')) {
            if (indeksKolom == 0) {
                r.hotel = kolom;
            } else if (indeksKolom == 3) {
                try {
                    r.tahun = std::stoi(kolom);
                } catch (...) {
                    r.tahun = 0;
                }
            } else if (indeksKolom == 4) {
                r.bulan = kolom;
            } else if (indeksKolom == 13) {
                r.country = kolom;
            } else if (indeksKolom == 27) {
                r.tarif = kolom;
            } else if (indeksKolom == 30) {
                r.status = kolom;
            }
            indeksKolom++;
        }

        daftar.push_back(std::move(r));
    }

    return daftar;
}
