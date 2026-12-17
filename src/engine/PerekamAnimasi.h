#ifndef PEREKAM_ANIMASI_H
#define PEREKAM_ANIMASI_H

#include <string>
#include <vector>
#include "../inti_algoritma/KontrakStrategi.h"

struct FrameWindowItem {
    int index;
    int idBaris;
    std::string country;
    int year;
    std::string month;
    std::string hotel;
};

struct FrameLinear {
    int step;
    int index;
    std::string country;
    bool matched;
    std::vector<FrameWindowItem> window;
};

struct TraceLinear {
    int totalSteps;
    bool found;
    int foundIndex;
    std::vector<FrameLinear> frames;
};

struct FrameBinary {
    int step;
    int depth;
    int low;
    int mid;
    int high;
    std::string midCountry;
    std::string decision;
    int idBaris;
    std::string hotel;
    int year;
    std::string month;
};

struct TraceBinary {
    int totalSteps;
    bool found;
    int foundIndex;
    std::vector<FrameBinary> frames;
};

class PerekamAnimasi {
public:
    static TraceLinear rekamLangkahLinear(
        const std::vector<Reservasi>& dataAsli,
        const std::string& target,
        int maxFrames = 64
    );

    static TraceBinary rekamLangkahBinary(
        const std::vector<Reservasi>& dataTerurut,
        const std::string& target
    );
};

#endif
