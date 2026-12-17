#ifndef KONTRAK_STRATEGI_H
#define KONTRAK_STRATEGI_H

#include <chrono>
#include <string>
#include <vector>

// 1. Data satu baris reservasi hotel
struct Reservasi {
    int idBaris;
    std::string hotel;
    int tahun;
    std::string bulan;
    std::string country;
    std::string tarif;
    std::string status;
};

// 2. Hasil satu kali pencarian
struct HasilCari {
    bool ketemu;
    int indeks;
    int langkah;
    double waktuNs;
};

// 3. Interface Strategy Pattern (wajib agar algoritma bisa ditukar)
class StrategiCari {
public:
    virtual HasilCari cari(
        const std::vector<Reservasi>& data,
        const std::string& targetNegara
    ) = 0;

    virtual ~StrategiCari() {
    }
};

// 4. Mesin pemanggil yang memakai StrategiCari + mengukur waktu murni
class MesinCari {
private:
    StrategiCari* strategi;

public:
    MesinCari(StrategiCari* strategiAwal) {
        strategi = strategiAwal;
    }

    // Tukar algoritma kapan saja tanpa mengubah pemanggil
    void gantiStrategi(StrategiCari* strategiBaru) {
        strategi = strategiBaru;
    }

    HasilCari cariSekali(
        const std::vector<Reservasi>& data,
        const std::string& targetNegara
    ) {
        std::chrono::steady_clock::time_point mulai = std::chrono::steady_clock::now();
        HasilCari hasil = strategi->cari(data, targetNegara);
        std::chrono::steady_clock::time_point selesai = std::chrono::steady_clock::now();

        std::chrono::duration<double, std::nano> durasi = selesai - mulai;
        hasil.waktuNs = durasi.count();
        return hasil;
    }

    // Ulang beberapa kali agar waktu berskala nanodetik tetap akurat
    double ukurRataRataNs(
        const std::vector<Reservasi>& data,
        const std::string& targetNegara,
        int jumlahUlang
    ) {
        volatile int penampung = 0;
        std::chrono::steady_clock::time_point mulai = std::chrono::steady_clock::now();

        for (int i = 0; i < jumlahUlang; i++) {
            HasilCari hasil = strategi->cari(data, targetNegara);
            penampung = penampung + hasil.indeks;
        }

        std::chrono::steady_clock::time_point selesai = std::chrono::steady_clock::now();
        (void)penampung;

        std::chrono::duration<double, std::nano> total = selesai - mulai;
        return total.count() / jumlahUlang;
    }
};

#endif
