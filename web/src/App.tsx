import { CommandIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useShortcut, useShortcutHint } from "@ui-sdk/react/shortcuts";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";

import {
  CommandPaletteDialog,
  type PaletteTabId,
} from "@/components/glass-extras/CommandPaletteDialog";
import { GlassTooltip } from "@/components/glass-extras/GlassTooltip";
import { GlassButton, GlassTabs } from "@/components/liquid-glass";
import { flushGlassControlsTheme } from "@/components/liquid-glass/controls/glass/runtime";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { getGlassEngine, setGlassTempo } from "@/components/liquid-glass/engine";
import {
  sweepFrom,
  sweepPage,
  warmSweep,
} from "@/components/liquid-glass/glass-sweep";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import {
  IS_WASM_MODE,
  fetchBenchmark,
  fetchCoreFiles,
  fetchCustomBenchmark,
  fetchInfo,
  fetchSearch,
} from "@/lib/api";
import {
  exportAllChartsToDisk,
  exportCustomChartsToDisk,
} from "@/lib/chartExport";
import type {
  BenchmarkResponse,
  CoreFile,
  InfoResponse,
  SearchMode,
  SearchResponse,
} from "@/lib/types";
import { CariView } from "@/views/CariView";
import { GrafikView } from "@/views/GrafikView";
import { KeputusanView } from "@/views/KeputusanView";
import { TracerView } from "@/views/TracerView";

type TabId = PaletteTabId;

if (typeof window !== "undefined") {
  setGlassTempo("quick");
}

// Konfigurasi resmi transisi tema Light <-> Dark dari liquidglass.onemorethink.dev/docs/sweep
const THEME_TURN = {
  look: "band" as const,
  gather: 620,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  run: 2700,
  tight: 28,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
};

const TAB_OPTIONS: { value: TabId; label: string }[] = [
  { value: "cari", label: "Cari Tamu" },
  { value: "tracer", label: "Live Tracer" },
  { value: "grafik", label: "Grafik & Uji" },
  { value: "keputusan", label: "Keputusan & Kode" },
];

interface AppHeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  darkMode: boolean;
  paletteShortcutText: string;
  paletteAriaKeyshortcuts: string | undefined;
  onOpenPalette: () => void;
  themeAnchorRef: RefObject<HTMLDivElement | null>;
  onTriggerThemeSweep: (nextDark: boolean, anchorEl?: Element | null) => void;
}

const AppHeader = memo(function AppHeader({
  activeTab,
  onTabChange,
  darkMode,
  paletteShortcutText,
  paletteAriaKeyshortcuts,
  onOpenPalette,
  themeAnchorRef,
  onTriggerThemeSweep,
}: AppHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] px-4 py-2.5 sm:px-6">
      <div data-glass-skip="" className="flex items-center gap-2.5">
        <div className="flex size-8 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-teal-500 text-xs font-bold text-white shadow-xs">
          G
        </div>
        <div>
          <h1 className="text-sm font-bold tracking-tight">Grand Search Desk</h1>
          <p className="text-[11px] text-[var(--text-muted)]">
            Dataset Hotel · Engine C++
          </p>
        </div>
      </div>

      <GlassTabs<TabId>
        aria-label="Navigasi Halaman Utama"
        size="md"
        value={activeTab}
        onValueChange={onTabChange}
        options={TAB_OPTIONS}
      />

      <div className="flex items-center gap-2.5">
        <GlassTooltip label="Palet Perintah Cepat" shortcut="mod+k" side="bottom">
          <GlassButton
            size="sm"
            material="clear"
            aria-label="Buka palet perintah cepat"
            aria-keyshortcuts={paletteAriaKeyshortcuts}
            icon={<HugeiconsIcon icon={CommandIcon} />}
            iconPosition="start"
            onClick={onOpenPalette}
            className="hidden sm:inline-flex"
          >
            <span className="font-mono text-xs">{paletteShortcutText}</span>
          </GlassButton>
        </GlassTooltip>

        <div
          id="theme-switch-anchor"
          ref={themeAnchorRef}
          data-sweep-keep=""
          className="flex items-center rounded-full"
        >
          <Switch
            size="sm"
            label={darkMode ? "Dark Obsidian" : "Apple Frost"}
            labelSide="left"
            color="#0d9488"
            checked={darkMode}
            onChange={(next) =>
              onTriggerThemeSweep(next, themeAnchorRef.current)
            }
          />
        </div>
      </div>
    </header>
  );
});

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>("cari");
  const [visitedTabs, setVisitedTabs] = useState<Record<TabId, boolean>>({
    cari: true,
    tracer: false,
    grafik: false,
    keputusan: false,
  });
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    setVisitedTabs((prev) =>
      prev[activeTab] ? prev : { ...prev, [activeTab]: true }
    );
  }, [activeTab]);

  const selectTab = useCallback((nextTab: TabId) => {
    setActiveTab(nextTab);
    setVisitedTabs((prev) =>
      prev[nextTab] ? prev : { ...prev, [nextTab]: true }
    );
  }, []);

  // Pastikan setiap elemen kaca pada tab baru langsung tergambar sinkron sebelum browser melukis Frame 1.
  useLayoutEffect(() => {
    getGlassEngine()?.flushVisible();
  }, [activeTab, visitedTabs]);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [info, setInfo] = useState<InfoResponse | null>(null);
  const [coreFiles, setCoreFiles] = useState<CoreFile[]>([]);

  const [countryInput, setCountryInput] = useState("BWA");
  const [nSize, setNSize] = useState(1000);
  const [mode, setMode] = useState<SearchMode>("both");
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);

  const [soal45Bench, setSoal45Bench] = useState<BenchmarkResponse | null>(null);
  const [fullBench, setFullBench] = useState<BenchmarkResponse | null>(null);
  const [benchLoading, setBenchLoading] = useState(false);

  const [customSizes, setCustomSizes] = useState<number[]>([
    100, 1000, 10000, 50000, 200000,
  ]);
  const [customBench, setCustomBench] = useState<BenchmarkResponse | null>(null);
  const [customBenchLoading, setCustomBenchLoading] = useState(false);
  const customBenchInitRef = useRef(false);
  const customBenchReqIdRef = useRef(0);

  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  const themeAnchorRef = useRef<HTMLDivElement | null>(null);
  const themeTurningRef = useRef(false);
  const darkModeRef = useRef(darkMode);
  darkModeRef.current = darkMode;

  // Hangatkan shader sweep di latar belakang agar transisi tema pertama langsung mulus
  useEffect(() => {
    const anchor = themeAnchorRef.current;
    if (!anchor) return;
    return warmSweep(anchor, "top");
  }, []);

  const triggerThemeSweep = useCallback(
    (nextDark: boolean, anchorEl?: Element | null) => {
      if (themeTurningRef.current || nextDark === darkModeRef.current) return;
      themeTurningRef.current = true;

      const applyTheme = () => {
        themeTurningRef.current = false;
        const html = document.documentElement;
        html.setAttribute("data-theme", nextDark ? "dark" : "light");
        html.classList.toggle("dark", nextDark);
        flushSync(() => setDarkMode(nextDark));
        void html.offsetHeight;
        flushGlassControlsTheme();
        getGlassEngine()?.flushTheme();
      };

      const target = anchorEl ?? themeAnchorRef.current;
      if (target) {
        try {
          const started = sweepPage({
            ...sweepFrom(target, "top"),
            tune: THEME_TURN,
            work: Promise.resolve(),
            change: applyTheme,
          });
          if (started) {
            window.setTimeout(() => {
              themeTurningRef.current = false;
            }, 3500);
            return;
          }
        } catch {
          // fallback langsung bila WebGL2 atau View Transitions tidak aktif
        }
      }
      applyTheme();
    },
    []
  );

  // Pintasan keyboard global (ui-sdk/react/shortcuts)
  const paletteShortcut = useShortcutHint("mod+k");
  useShortcut("mod+k", () => setPaletteOpen((open) => !open), {
    allowInInput: true,
    description: "Buka palet perintah cepat",
  });
  useShortcut(
    "mod+shift+l",
    () => triggerThemeSweep(!darkModeRef.current, themeAnchorRef.current),
    { allowInInput: true, description: "Ganti tema Light/Dark" }
  );
  useShortcut("1", () => selectTab("cari"), { description: "Tab Cari Tamu" });
  useShortcut("2", () => selectTab("tracer"), { description: "Tab Live Tracer" });
  useShortcut("3", () => selectTab("grafik"), { description: "Tab Grafik & Uji" });
  useShortcut("4", () => selectTab("keputusan"), {
    description: "Tab Keputusan & Kode",
  });

  const runSearch = useCallback(
    async (
      overrideCountry?: string,
      overrideN?: number,
      overrideMode?: SearchMode
    ) => {
      const target =
        (overrideCountry ?? countryInput).trim().toUpperCase() || "BWA";
      const nextN = overrideN ?? nSize;
      const nextMode = overrideMode ?? mode;
      setCountryInput(target);
      setNSize(nextN);
      setMode(nextMode);
      setSearchLoading(true);
      try {
        const res = await fetchSearch(target, nextN, nextMode);
        setSearchResult(res);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Gagal menjalankan pencarian C++"
        );
      } finally {
        setSearchLoading(false);
      }
    },
    [countryInput, nSize, mode]
  );

  useEffect(() => {
    void fetchInfo()
      .then(setInfo)
      .catch(() => undefined);
    void fetchCoreFiles()
      .then((res) => setCoreFiles(res.files))
      .catch(() => undefined);
    void runSearch("BWA", 1000, "both");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureBenchmarks = useCallback(async () => {
    if (soal45Bench && fullBench) {
      return { soal45: soal45Bench, full: fullBench };
    }
    setBenchLoading(true);
    try {
      const [b45, bFull] = await Promise.all([
        soal45Bench ? Promise.resolve(soal45Bench) : fetchBenchmark("soal45"),
        fullBench ? Promise.resolve(fullBench) : fetchBenchmark("full"),
      ]);
      setSoal45Bench(b45);
      setFullBench(bFull);
      return { soal45: b45, full: bFull };
    } finally {
      setBenchLoading(false);
    }
  }, [soal45Bench, fullBench]);

  const runCustomBenchmark = useCallback(async (sizes: number[]) => {
    const clean = Array.from(
      new Set(
        sizes
          .map((v) => Math.round(v))
          .filter((v) => Number.isFinite(v) && v >= 1 && v <= 500_000)
      )
    )
      .sort((a, b) => a - b)
      .slice(0, 15);
    if (!clean.length) return;
    const reqId = ++customBenchReqIdRef.current;
    setCustomSizes(clean);
    setCustomBenchLoading(true);
    try {
      const res = await fetchCustomBenchmark(clean);
      if (reqId === customBenchReqIdRef.current) {
        setCustomBench(res);
      }
    } catch (err) {
      if (reqId === customBenchReqIdRef.current) {
        toast.error(
          err instanceof Error ? err.message : "Gagal memuat benchmark kustom C++"
        );
      }
    } finally {
      if (reqId === customBenchReqIdRef.current) {
        setCustomBenchLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (activeTab === "grafik" || activeTab === "keputusan") {
      void ensureBenchmarks().catch((err) => {
        toast.error(
          err instanceof Error ? err.message : "Gagal memuat benchmark C++"
        );
      });
    }
    if (activeTab === "grafik" && !customBenchInitRef.current) {
      customBenchInitRef.current = true;
      void runCustomBenchmark(customSizes);
    }
  }, [activeTab, ensureBenchmarks, runCustomBenchmark, customSizes]);

  const openPalette = useCallback(() => setPaletteOpen(true), []);

  const handleLaunchSimulation = useCallback((anchorEl: HTMLElement | null) => {
    const switchToTracer = () => {
      flushSync(() => {
        selectTab("tracer");
        setAutoPlaySignal((s) => s + 1);
      });
    };

    if (anchorEl) {
      try {
        const played = sweepPage({
          ...sweepFrom(anchorEl, "right"),
          tune: { gather: 80, snap: 140, run: 520, release: 320 },
          work: Promise.resolve(),
          change: switchToTracer,
        });
        if (played) return;
      } catch {
        // fallback ke pergantian tab langsung
      }
    }
    selectTab("tracer");
    setAutoPlaySignal((s) => s + 1);
  }, [selectTab]);

  const handleExportCharts = useCallback(
    async (scale: "soal45" | "full" | "custom" = "full") => {
      if (scale === "custom") {
        const activeCustom =
          customBench ?? (await fetchCustomBenchmark(customSizes));
        if (!customBench) setCustomBench(activeCustom);
        const saved = await exportCustomChartsToDisk(activeCustom);
        toast.success(
          IS_WASM_MODE
            ? `${saved.length} grafik PNG Kustom diunduh`
            : `${saved.length} grafik PNG Kustom disimpan ke screenshots/`,
          {
            description: saved.join(", "),
          }
        );
        return;
      }
      const { soal45, full } = await ensureBenchmarks();
      const saved = await exportAllChartsToDisk(soal45, full);
      toast.success(
        IS_WASM_MODE
          ? `${saved.length} grafik PNG diunduh`
          : `${saved.length} grafik PNG disimpan ke screenshots/`,
        {
          description: saved.join(", "),
        }
      );
    },
    [customBench, customSizes, ensureBenchmarks]
  );

  return (
    <div className="relative grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
      {/* Lapisan latar belakang DOM bergradasi warna kaya agar kaca Liquid Glass membiaskan tepi warna dengan jelas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: darkMode
              ? "linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)"
              : "linear-gradient(to right, rgba(15,23,42,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.045) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div
          className="absolute -top-40 -left-24 h-[560px] w-[560px] rounded-full"
          style={{
            background: darkMode
              ? "radial-gradient(circle, rgba(244,63,94,0.28) 0%, rgba(244,63,94,0.07) 42%, transparent 72%)"
              : "radial-gradient(circle, rgba(244,63,94,0.24) 0%, rgba(244,63,94,0.08) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute -top-28 right-[-80px] h-[580px] w-[580px] rounded-full"
          style={{
            background: darkMode
              ? "radial-gradient(circle, rgba(20,184,166,0.30) 0%, rgba(20,184,166,0.08) 44%, transparent 72%)"
              : "radial-gradient(circle, rgba(20,184,166,0.26) 0%, rgba(20,184,166,0.09) 46%, transparent 72%)",
          }}
        />
        <div
          className="absolute top-1/3 left-1/2 h-[440px] w-[440px] -translate-x-1/2 rounded-full"
          style={{
            background: darkMode
              ? "radial-gradient(circle, rgba(245,158,11,0.12) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(245,158,11,0.16) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute bottom-[-210px] left-1/3 h-[540px] w-[680px] rounded-full"
          style={{
            background: darkMode
              ? "radial-gradient(circle, rgba(56,189,248,0.18) 0%, transparent 72%)"
              : "radial-gradient(circle, rgba(56,189,248,0.22) 0%, transparent 72%)",
          }}
        />
      </div>

      {/* Header Navigasi Atas (terisolasi React.memo agar Switch tidak repaint saat state konten berubah) */}
      <AppHeader
        activeTab={activeTab}
        onTabChange={selectTab}
        darkMode={darkMode}
        paletteShortcutText={paletteShortcut.text}
        paletteAriaKeyshortcuts={paletteShortcut.ariaKeyshortcuts}
        onOpenPalette={openPalette}
        themeAnchorRef={themeAnchorRef}
        onTriggerThemeSweep={triggerThemeSweep}
      />

      {/* Area Konten Utama — tab yang sudah dikunjungi tetap hangat agar perpindahan bebas jeda shadow */}
      <main className="relative min-h-0 overflow-hidden">
        {visitedTabs.cari && (
          <div
            className={activeTab === "cari" ? "h-full min-h-0" : "hidden"}
            aria-hidden={activeTab !== "cari"}
          >
            <CariView
              info={info}
              countryInput={countryInput}
              onCountryInputChange={setCountryInput}
              nSize={nSize}
              onNSizeChange={setNSize}
              mode={mode}
              onModeChange={setMode}
              searchResult={searchResult}
              loading={searchLoading}
              onRunSearch={runSearch}
              onLaunchSimulation={handleLaunchSimulation}
            />
          </div>
        )}

        {visitedTabs.tracer && (
          <div
            className={activeTab === "tracer" ? "h-full min-h-0" : "hidden"}
            aria-hidden={activeTab !== "tracer"}
          >
            <TracerView
              searchResult={searchResult}
              coreFiles={coreFiles}
              autoPlaySignal={autoPlaySignal}
              isActive={activeTab === "tracer"}
              darkMode={darkMode}
              onQuickPresetSearch={runSearch}
            />
          </div>
        )}

        {visitedTabs.grafik && (
          <div
            className={activeTab === "grafik" ? "h-full min-h-0" : "hidden"}
            aria-hidden={activeTab !== "grafik"}
          >
            <GrafikView
              soal45Bench={soal45Bench}
              fullBench={fullBench}
              customBench={customBench}
              customSizes={customSizes}
              loading={benchLoading}
              customLoading={customBenchLoading}
              onRunCustomBenchmark={runCustomBenchmark}
              onExportCharts={handleExportCharts}
            />
          </div>
        )}

        {visitedTabs.keputusan && (
          <div
            className={activeTab === "keputusan" ? "h-full min-h-0" : "hidden"}
            aria-hidden={activeTab !== "keputusan"}
          >
            <KeputusanView
              fullBench={fullBench}
              coreFiles={coreFiles}
              currentSearchN={nSize}
            />
          </div>
        )}
      </main>

      <CommandPaletteDialog
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        topCountries={info?.top_countries ?? []}
        darkMode={darkMode}
        onSelectCountry={(code) => {
          selectTab("cari");
          void runSearch(code, nSize, mode);
        }}
        onNavigateTab={selectTab}
        onToggleTheme={(el) => triggerThemeSweep(!darkModeRef.current, el)}
        onExportCharts={() => {
          selectTab("grafik");
          void handleExportCharts();
        }}
      />

      <GlassToaster
        side="bottom"
        align="end"
        title="Notifikasi"
        labels={{ less: "Lipat", clear: "Bersihkan" }}
      />
    </div>
  );
}

export default App;
