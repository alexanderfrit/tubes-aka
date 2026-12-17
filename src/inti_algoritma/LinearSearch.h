#ifndef LINEAR_SEARCH_H
#define LINEAR_SEARCH_H

#include "KontrakStrategi.h"

// Pencarian Linear (Iteratif): periksa data satu per satu dari awal sampai akhir.
class LinearSearch : public StrategiCari {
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

        // 1. Cek setiap elemen mulai dari indeks 0 sampai terakhir
        for (int i = 0; i < jumlahData; i++) {
            hasil.langkah = hasil.langkah + 1;

            // 2. Jika kode negara cocok, langsung berhenti dan kembalikan posisinya
            if (data[i].country == targetNegara) {
                hasil.ketemu = true;
                hasil.indeks = i;
                return hasil;
            }
        }

        // 3. Jika sampai akhir tidak ada yang cocok
        return hasil;
    }
};

#endif
