#ifndef PEMBACA_CSV_H
#define PEMBACA_CSV_H

#include <string>
#include <vector>
#include "../inti_algoritma/KontrakStrategi.h"

class PembacaCSV {
public:
    static std::vector<Reservasi> muatDariFile(const std::string& jalurFile);
};

#endif
