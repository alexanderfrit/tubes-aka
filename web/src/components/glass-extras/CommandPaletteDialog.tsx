import {
  Download01Icon,
  Globe02Icon,
  Layers01Icon,
  Moon02Icon,
  SparklesIcon,
  Sun01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useMemo } from "react";

import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import {
  GlassSearch,
  type GlassSearchLayer,
} from "@/components/liquid-glass/glass-search";
import { formatNumber } from "@/lib/api";
import type { CountryCount } from "@/lib/types";

export type PaletteTabId = "cari" | "tracer" | "grafik" | "keputusan";

interface CommandPaletteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topCountries: CountryCount[];
  darkMode: boolean;
  onSelectCountry: (code: string) => void;
  onNavigateTab: (tab: PaletteTabId) => void;
  onToggleTheme: (anchorEl: Element | null) => void;
  onExportCharts: () => void;
}

export function CommandPaletteDialog({
  open,
  onOpenChange,
  topCountries,
  darkMode,
  onSelectCountry,
  onNavigateTab,
  onToggleTheme,
  onExportCharts,
}: CommandPaletteDialogProps) {
  const layers = useMemo<GlassSearchLayer[]>(() => {
    const presetItems = [
      {
        value: "BWA",
        label: "BWA — Target Tengah",
        description: "497 langkah Linear vs 10 langkah Binary pada n=1.000",
        keywords: ["bwa", "tengah", "simulasi"],
      },
      {
        value: "PRT",
        label: "PRT — Paling Populer (Baris 1)",
        description: "Best Case Linear Search (1 langkah)",
        keywords: ["prt", "portugal", "best"],
      },
      {
        value: "ZZZ",
        label: "ZZZ — Tidak Ada (Worst Case)",
        description: "Seluruh n baris diperiksa pada Linear Search",
        keywords: ["zzz", "kosong", "worst"],
      },
      {
        value: "KIR",
        label: "KIR — Negara Langka (1 reservasi)",
        description: "Hanya muncul 1 kali dari 119.390 reservasi",
        keywords: ["kir", "langka"],
      },
      ...topCountries.slice(0, 10).map((c) => ({
        value: c.code,
        label: `${c.code} — ${formatNumber(c.count)} reservasi`,
        description: "Cari negara ini di dataset",
        keywords: [c.code.toLowerCase()],
      })),
    ];

    return [
      {
        value: "negara",
        label: "Negara",
        icon: <HugeiconsIcon icon={Globe02Icon} />,
        items: presetItems,
        search: async (query) => {
          const clean = query.trim().toUpperCase().replace(/[^A-Z]/g, "");
          if (clean.length < 2 || clean.length > 4) return [];
          return [
            {
              value: clean,
              label: `Cari kode negara "${clean}"`,
              description: "Jalankan pencarian langsung lewat engine C++",
              keywords: [clean.toLowerCase()],
            },
          ];
        },
      },
      {
        value: "halaman",
        label: "Halaman",
        icon: <HugeiconsIcon icon={Layers01Icon} />,
        items: [
          {
            value: "tab:cari",
            label: "Cari Tamu (Pintasan 1)",
            description: "Cari reservasi & bandingkan metrik utama",
            keywords: ["cari", "search", "kpi"],
          },
          {
            value: "tab:tracer",
            label: "Live Tracer (Pintasan 2)",
            description: "Visualisasi eksekusi kode C++ baris demi baris",
            keywords: ["tracer", "simulasi", "live", "animasi"],
          },
          {
            value: "tab:grafik",
            label: "Grafik & Uji (Pintasan 3)",
            description: "Benchmark empiris & ekspor 3 grafik PNG",
            keywords: ["grafik", "benchmark", "chart", "png"],
          },
          {
            value: "tab:keputusan",
            label: "Keputusan & Kode (Pintasan 4)",
            description: "Simulator titik impas k* & kode C++",
            keywords: ["adr", "keputusan", "kode", "c++"],
          },
        ],
      },
      {
        value: "aksi",
        label: "Aksi",
        icon: <HugeiconsIcon icon={SparklesIcon} />,
        items: [
          {
            value: "act:theme",
            label: darkMode
              ? "Ganti ke Tema Apple Frost (Terang)"
              : "Ganti ke Tema Dark Obsidian (Gelap)",
            description: "Ubah tampilan terang / gelap",
            icon: <HugeiconsIcon icon={darkMode ? Sun01Icon : Moon02Icon} />,
            keywords: ["tema", "theme", "dark", "light", "gelap", "terang"],
          },
          {
            value: "act:export",
            label: "Simpan 3 Grafik PNG ke screenshots/",
            description: "Ekspor skala Soal 45, Skala Penuh & Titik Impas",
            icon: <HugeiconsIcon icon={Download01Icon} />,
            keywords: ["ekspor", "export", "png", "simpan"],
          },
        ],
      },
    ];
  }, [topCountries, darkMode]);

  return (
    <GlassDialog open={open} onOpenChange={onOpenChange}>
      <GlassDialogContent className="w-[min(34rem,calc(100vw-2rem))]! max-w-[34rem]! p-5!">
        <GlassDialogTitle className="sr-only">
          Pencarian Cepat & Perintah
        </GlassDialogTitle>
        <GlassDialogDescription className="sr-only">
          Pilih kode negara, buka halaman aplikasi, atau jalankan aksi cepat.
        </GlassDialogDescription>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-current/70">
            <span className="font-semibold">Palet Perintah Cepat</span>
            <span className="font-mono text-[11px]">Esc</span>
          </div>

          <GlassSearch
            arrive={true}
            tempo="quick"
            layersAfter={600}
            label="Cari negara atau perintah"
            placeholder="Cari kode / menu..."
            empty="Tidak ada hasil cocok — coba BWA, PRT, ZZZ, atau tab"
            layers={layers}
            className="w-full!"
            onAction={(item, layer) => {
              onOpenChange(false);
              if (layer.value === "halaman" && item.value.startsWith("tab:")) {
                onNavigateTab(item.value.replace("tab:", "") as PaletteTabId);
                return;
              }
              if (layer.value === "aksi") {
                if (item.value === "act:theme") {
                  onToggleTheme(document.getElementById("theme-switch-anchor"));
                } else if (item.value === "act:export") {
                  onExportCharts();
                }
                return;
              }
              onSelectCountry(item.value);
            }}
          />

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
            <span className="opacity-65">Cepat:</span>
            {["BWA", "PRT", "ZZZ"].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onSelectCountry(code);
                }}
                className="cursor-pointer rounded-full bg-current/10 px-2.5 py-0.5 font-mono font-semibold hover:bg-current/20"
              >
                {code}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onNavigateTab("tracer");
              }}
              className="cursor-pointer rounded-full bg-current/10 px-2.5 py-0.5 font-medium hover:bg-current/20"
            >
              Live Tracer
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-current/10 pt-2.5 text-[11px] opacity-75">
            <span className="rounded bg-current/10 px-1.5 py-0.5 font-mono">1–4</span>
            <span>Pindah tab</span>
            <span className="ml-2 rounded bg-current/10 px-1.5 py-0.5 font-mono">
              Space
            </span>
            <span>Putar Tracer</span>
            <span className="ml-2 rounded bg-current/10 px-1.5 py-0.5 font-mono">
              ← / →
            </span>
            <span>Langkah</span>
          </div>
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
