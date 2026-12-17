#ifndef URUTKAN_DATA_H
#define URUTKAN_DATA_H

#include "KontrakStrategi.h"

// Menggabungkan dua potongan data yang sudah terurut menjadi satu bagian terurut
inline void gabungkan(
    std::vector<Reservasi>& data,
    int kiri,
    int tengah,
    int kanan
) {
    int panjangKiri = tengah - kiri + 1;
    int panjangKanan = kanan - tengah;

    std::vector<Reservasi> simpanKiri(panjangKiri);
    std::vector<Reservasi> simpanKanan(panjangKanan);

    for (int i = 0; i < panjangKiri; i++) {
        simpanKiri[i] = data[kiri + i];
    }
    for (int j = 0; j < panjangKanan; j++) {
        simpanKanan[j] = data[tengah + 1 + j];
    }

    int i = 0;
    int j = 0;
    int k = kiri;

    while (i < panjangKiri && j < panjangKanan) {
        if (simpanKiri[i].country <= simpanKanan[j].country) {
            data[k] = simpanKiri[i];
            i = i + 1;
        } else {
            data[k] = simpanKanan[j];
            j = j + 1;
        }
        k = k + 1;
    }

    while (i < panjangKiri) {
        data[k] = simpanKiri[i];
        i = i + 1;
        k = k + 1;
    }

    while (j < panjangKanan) {
        data[k] = simpanKanan[j];
        j = j + 1;
        k = k + 1;
    }
}

// Merge Sort manual (tanpa std::sort) untuk mengurutkan kolom country dari A ke Z
inline void mergeSort(std::vector<Reservasi>& data, int kiri, int kanan) {
    if (kiri >= kanan) {
        return;
    }
    int tengah = (kiri + kanan) / 2;
    mergeSort(data, kiri, tengah);
    mergeSort(data, tengah + 1, kanan);
    gabungkan(data, kiri, tengah, kanan);
}

inline void urutkanBerdasarkanNegara(std::vector<Reservasi>& data) {
    int jumlahData = data.size();
    if (jumlahData <= 1) {
        return;
    }
    mergeSort(data, 0, jumlahData - 1);
}

#endif
