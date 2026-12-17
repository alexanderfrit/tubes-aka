#ifndef BINARY_SEARCH_H
#define BINARY_SEARCH_H

#include "KontrakStrategi.h"

// Pencarian Binary (Rekursif): membelah rentang data terurut jadi dua tiap langkah.
class BinarySearch : public StrategiCari {
private:
    int cariDiRentang(
        const std::vector<Reservasi>& data,
        const std::string& targetNegara,
        int kiri,
        int kanan,
        int& langkah
    ) {
        // 1. Jika batas kiri melewati kanan, rentang habis (data tidak ada)
        if (kiri > kanan) {
            return -1;
        }

        // 2. Ambil posisi tengah dan catat 1 langkah perbandingan
        int tengah = (kiri + kanan) / 2;
        langkah = langkah + 1;

        // 3. Jika negara di tengah sama dengan target, langsung ketemu
        if (data[tengah].country == targetNegara) {
            return tengah;
        }

        // 4. Jika target lebih kecil secara alfabet, cari di belahan kiri
        if (targetNegara < data[tengah].country) {
            return cariDiRentang(data, targetNegara, kiri, tengah - 1, langkah);
        }

        // 5. Jika target lebih besar, cari di belahan kanan
        return cariDiRentang(data, targetNegara, tengah + 1, kanan, langkah);
    }

public:
    HasilCari cari(
        const std::vector<Reservasi>& data,
        const std::string& targetNegara
    ) override {
        HasilCari hasil;
        hasil.ketemu = false;
        hasil.indeks = -1;
        hasil.langkah = 0;
        hasil.waktuNs = 0.0;

        int jumlahData = data.size();
        if (jumlahData == 0) {
            return hasil;
        }

        int posisi = cariDiRentang(data, targetNegara, 0, jumlahData - 1, hasil.langkah);
        if (posisi != -1) {
            hasil.ketemu = true;
            hasil.indeks = posisi;
        }
        return hasil;
    }
};

#endif
