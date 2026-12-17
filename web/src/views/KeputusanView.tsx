import {
  Copy01Icon,
  InformationCircleIcon,
  Maximize01Icon,
  Tick01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { GlassResizableSplit } from "@/components/glass-extras/GlassResizableSplit";
import { GlassTooltip } from "@/components/glass-extras/GlassTooltip";
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassTabs,
} from "@/components/liquid-glass";
import { RangeSlider } from "@/components/liquid-glass/controls/RangeSlider";
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from "@/components/liquid-glass/glass-accordion";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from "@/components/liquid-glass/glass-dialog";
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverDescription,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { toast } from "@/components/liquid-glass/glass-toast";
import {
  DATASET_ROWS,
  fetchCustomBenchmark,
  formatDurationNs,
  formatNumber,
  MAX_N_SIZE,
} from "@/lib/api";
import { highlightCppLine } from "@/lib/cppHighlight";
import type { BenchmarkResponse, BenchmarkRow, CoreFile } from "@/lib/types";

interface KeputusanViewProps {
  fullBench: BenchmarkResponse | null;
  coreFiles: CoreFile[];
  currentSearchN: number;
}

type FocusN = "1000" | "20000" | "119390" | "custom";

export function KeputusanView({
  fullBench,
  coreFiles,
  currentSearchN,
}: KeputusanViewProps) {
  const [selectedN, setSelectedN] = useState<FocusN>("119390");
  const [queriesK, setQueriesK] = useState<number>(2000);
  const [selectedFile, setSelectedFile] = useState<string>("LinearSearch.h");
  const [copied, setCopied] = useState(false);

  const [customNDraft, setCustomNDraft] = useState<string>(
    String(currentSearchN || 250000)
  );
  const [customRow, setCustomRow] = useState<BenchmarkRow | null>(null);
  const [customLoading, setCustomLoading] = useState(false);

  const runCustomN = useCallback(async (candidateN: number) => {
    if (
      !Number.isFinite(candidateN) ||
      candidateN < 1 ||
      candidateN > MAX_N_SIZE
    ) {
      toast.error(
        `Masukkan nilai n antara 1 sampai ${formatNumber(MAX_N_SIZE)}`
      );
      return;
    }
    const cleanN = Math.round(candidateN);
    setCustomNDraft(String(cleanN));
    setCustomLoading(true);
    try {
      const res = await fetchCustomBenchmark([cleanN]);
      if (res.rows[0]) {
        setCustomRow(res.rows[0]);
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal menguji ukuran n kustom untuk ADR"
      );
    } finally {
      setCustomLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedN === "custom" && !customRow && !customLoading) {
      void runCustomN(currentSearchN || 250000);
    }
  }, [selectedN, customRow, customLoading, currentSearchN, runCustomN]);

  const row = useMemo(() => {
    if (selectedN === "custom") {
      return customRow ?? fullBench?.rows[fullBench.rows.length - 1] ?? null;
    }
    if (!fullBench?.rows.length) return null;
    const targetN = Number(selectedN);
    return (
      fullBench.rows.find((r) => r.n === targetN) ??
      fullBench.rows[fullBench.rows.length - 1]
    );
  }, [fullBench, selectedN, customRow]);

  const kStarAvg =
    row && row.k_star_avg > 0 ? Math.round(row.k_star_avg) : 1750;
  const maxK = useMemo(
    () => Math.max(4000, Math.ceil((kStarAvg * 2.4) / 500) * 500),
    [kStarAvg]
  );

  useEffect(() => {
    setQueriesK(Math.min(maxK, Math.max(100, Math.round(kStarAvg * 1.15))));
  }, [selectedN, kStarAvg, maxK]);

  const activeFile = useMemo(
    () =>
      coreFiles.find((f) => f.name === selectedFile) ?? coreFiles[0] ?? null,
    [coreFiles, selectedFile]
  );

  const fileLines = useMemo(
    () => (activeFile?.content ?? "").replace(/\r\n/g, "\n").split("\n"),
    [activeFile]
  );

  const highlightedFileLines = useMemo(
    () => fileLines.map((lineText) => highlightCppLine(lineText)),
    [fileLines]
  );

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      toast.success(`Kode ${activeFile.name} disalin ke clipboard`);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Gagal menyalin ke clipboard");
    }
  };

  const linTotalNs = row ? queriesK * row.average.lin_ns : 0;
  const binTotalNs = row ? row.sort_time_ns + queriesK * row.average.bin_ns : 0;
  const binaryWins = row ? binTotalNs < linTotalNs : false;

  const w = 520;
  const h = 162;
  const padL = 56;
  const padR = 16;
  const padT = 16;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const yMaxNs = row
    ? Math.max(
        maxK * row.average.lin_ns,
        row.sort_time_ns + maxK * row.average.bin_ns,
        1
      ) * 1.12
    : 1;
  const xToPx = (k: number) => padL + (Math.min(k, maxK) / maxK) * plotW;
  const yToPx = (ns: number) => padT + plotH - (ns / yMaxNs) * plotH;

  const leftPane = (
    <section className="panel-surface thin-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-2xl p-4 [scrollbar-gutter:stable]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">
            Simulator Titik Impas (k*)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Kapan biaya MergeSort awal terbayar oleh kecepatan Binary Search?
          </p>
        </div>
        <GlassTabs<FocusN>
          aria-label="Pilih ukuran dataset"
          size="sm"
          value={selectedN}
          onValueChange={setSelectedN}
          options={[
            { value: "1000", label: "1.000" },
            { value: "20000", label: "20.000" },
            { value: "119390", label: "119.390" },
            { value: "custom", label: "Kustom" },
          ]}
        />
      </div>

      {selectedN === "custom" && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-code)] px-3 py-2">
          <GlassInput
            size="sm"
            clearable={true}
            clearLabel="Bersihkan"
            aria-label="Input ukuran n kustom untuk simulator titik impas"
            inputMode="numeric"
            start="n ="
            end="baris"
            value={customNDraft}
            onValueChange={(val) =>
              setCustomNDraft(val.replace(/[^0-9]/g, ""))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runCustomN(Number(customNDraft));
              }
            }}
            className="w-48"
          />
          <GlassButton
            size="sm"
            material="tinted"
            disabled={customLoading}
            onClick={() => void runCustomN(Number(customNDraft))}
            className="w-[96px] bg-slate-900 text-white dark:bg-white dark:text-slate-950"
          >
            {customLoading ? "Menguji..." : "Uji n"}
          </GlassButton>
          {row && (row.bootstrapped || row.n > DATASET_ROWS) && (
            <GlassBadge
              speed={0}
              className="w-auto! bg-amber-500 px-2.5 text-[11px]! text-white"
            >
              Diperluas
            </GlassBadge>
          )}
        </div>
      )}

      {/* Slider jumlah kueri k */}
      <div className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-code)] p-3">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium">
            Jumlah Pencarian:{" "}
            <strong className="font-mono text-sm">
              k = {formatNumber(queriesK)}
            </strong>{" "}
            kali
          </span>
          <button
            type="button"
            onClick={() => setQueriesK(kStarAvg)}
            className="cursor-pointer rounded-full border border-amber-500/40 bg-amber-500/12 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300"
          >
            Lompat ke k* ({formatNumber(kStarAvg)})
          </button>
        </div>
        <RangeSlider
          size="md"
          trackStyle="glass"
          tone="amber"
          className="max-w-none"
          label=""
          showValue={false}
          min={1}
          max={maxK}
          step={10}
          color="#d97706"
          value={queriesK}
          onChange={(val) => {
            setQueriesK(Math.max(1, Math.round(val)));
          }}
        />
      </div>

      {/* Grafik Break-Even SVG */}
      {row && (
        <div
          data-glass-skip=""
          className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-code)] p-3"
        >
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-medium text-[var(--text-secondary)]">
              Total Waktu Kumulatif vs Jumlah Kueri (k)
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: "var(--coral)" }}
                />
                k × Linear
              </span>
              <span className="flex items-center gap-1">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: "var(--teal)" }}
                />
                MergeSort + k × Binary
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full overflow-visible">
            {[0, 0.5, 1].map((r) => {
              const gy = padT + plotH - r * plotH;
              return (
                <g key={r}>
                  <line
                    x1={padL}
                    y1={gy}
                    x2={padL + plotW}
                    y2={gy}
                    stroke="currentColor"
                    strokeOpacity={r === 0 ? 0.22 : 0.08}
                    strokeDasharray={r === 0 ? undefined : "3 3"}
                  />
                  <text
                    x={padL - 8}
                    y={gy + 3.5}
                    textAnchor="end"
                    className="fill-[var(--text-muted)] font-mono text-[10px]"
                  >
                    {formatDurationNs(yMaxNs * r)}
                  </text>
                </g>
              );
            })}

            <line
              x1={xToPx(0)}
              y1={yToPx(0)}
              x2={xToPx(maxK)}
              y2={yToPx(maxK * row.average.lin_ns)}
              stroke="var(--coral)"
              strokeWidth={2.5}
            />

            <line
              x1={xToPx(0)}
              y1={yToPx(row.sort_time_ns)}
              x2={xToPx(maxK)}
              y2={yToPx(row.sort_time_ns + maxK * row.average.bin_ns)}
              stroke="var(--teal)"
              strokeWidth={2.5}
            />

            {kStarAvg <= maxK && (
              <g>
                <line
                  x1={xToPx(kStarAvg)}
                  y1={padT}
                  x2={xToPx(kStarAvg)}
                  y2={padT + plotH}
                  stroke="var(--amber)"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                />
                <circle
                  cx={xToPx(kStarAvg)}
                  cy={yToPx(kStarAvg * row.average.lin_ns)}
                  r={5}
                  fill="var(--amber)"
                />
                <text
                  x={xToPx(kStarAvg)}
                  y={padT + 10}
                  textAnchor={kStarAvg > maxK * 0.7 ? "end" : "start"}
                  dx={kStarAvg > maxK * 0.7 ? -6 : 6}
                  className="fill-amber-600 dark:fill-amber-300 font-mono text-[10px] font-semibold"
                >
                  k* = {formatNumber(kStarAvg)}
                </text>
              </g>
            )}

            <line
              x1={xToPx(queriesK)}
              y1={padT}
              x2={xToPx(queriesK)}
              y2={padT + plotH}
              stroke="currentColor"
              strokeOpacity={0.35}
              strokeWidth={1.4}
            />
            <circle cx={xToPx(queriesK)} cy={yToPx(linTotalNs)} r={4} fill="var(--coral)" />
            <circle cx={xToPx(queriesK)} cy={yToPx(binTotalNs)} r={4} fill="var(--teal)" />

            {[0, 0.5, 1].map((t) => {
              const kv = Math.round(t * maxK);
              return (
                <text
                  key={t}
                  x={xToPx(kv)}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  className="fill-[var(--text-muted)] font-mono text-[10px]"
                >
                  {formatNumber(kv)}
                </text>
              );
            })}
          </svg>
        </div>
      )}

      {/* Keputusan Rekayasa Mini ADR Berbingkai GlassCard + GlassPopover Rumus */}
      <GlassCard
        tint={0.8}
        blur={4}
        className="relative shrink-0 overflow-hidden rounded-2xl p-3.5 text-xs leading-relaxed"
      >
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-6 top-0 z-10 h-px bg-gradient-to-r from-transparent ${
            binaryWins ? "via-teal-500/55" : "via-rose-500/55"
          } to-transparent`}
        />
        <span
          aria-hidden
          className={`pointer-events-none absolute -top-10 right-2 z-0 h-20 w-44 rounded-full ${
            binaryWins ? "bg-teal-500" : "bg-rose-500"
          } opacity-20 blur-2xl dark:opacity-28`}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="text-sm font-bold">
            {binaryWins
              ? "Rekomendasi: Binary Search + Urutkan Awal"
              : "Rekomendasi: Linear Search"}
          </span>
          <GlassBadge
            speed={0}
            className={
              binaryWins ? "bg-teal-600 text-white" : "bg-rose-600 text-white"
            }
          >
            {binaryWins ? "Binary" : "Linear"}
          </GlassBadge>
        </div>
        <p className="relative z-10 mt-1.5 text-[var(--text-secondary)]">
          {binaryWins ? (
            <>
              Pada <strong className="font-mono">{formatNumber(queriesK)}</strong>{" "}
              kueri, total waktu Binary + MergeSort awal (
              <strong className="font-mono">{formatDurationNs(binTotalNs)}</strong>
              ) lebih cepat dibanding Linear Search (
              <strong className="font-mono">{formatDurationNs(linTotalNs)}</strong>
              ). Biaya pengurutan terbayar setelah{" "}
              <strong className="font-mono">{formatNumber(kStarAvg)}</strong> kueri.
            </>
          ) : (
            <>
              Pada <strong className="font-mono">{formatNumber(queriesK)}</strong>{" "}
              kueri, Linear Search hanya butuh{" "}
              <strong className="font-mono">{formatDurationNs(linTotalNs)}</strong>,
              jauh lebih hemat dibanding membayar MergeSort awal sebesar{" "}
              <strong className="font-mono">
                {formatDurationNs(row?.sort_time_ns ?? 0)}
              </strong>
              . Binary baru unggul jika k ≥{" "}
              <strong className="font-mono">{formatNumber(kStarAvg)}</strong>.
            </>
          )}
        </p>

        <div className="relative z-10 mt-2.5 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            Titik impas: k* ≈ {formatNumber(kStarAvg)}
          </span>
          <GlassPopover from="bottom" tempo="quick">
            <GlassPopoverTrigger aria-label="Buka rincian rumus k*" className="px-4!">
              <HugeiconsIcon icon={InformationCircleIcon} />
              Rumus k*
            </GlassPopoverTrigger>
            <GlassPopoverContent over="edge" side="top" className="w-80!">
              <GlassPopoverTitle>Perhitungan Break-Even Point</GlassPopoverTitle>
              <GlassPopoverDescription>
                <span className="font-mono font-semibold">
                  k* = T_sort / (T_linear − T_binary)
                </span>
                {row && (
                  <>
                    <br />
                    Pada n = {formatNumber(row.n)}: MergeSort{" "}
                    <span className="font-mono">
                      {formatDurationNs(row.sort_time_ns)}
                    </span>{" "}
                    ÷ selisih{" "}
                    <span className="font-mono">
                      {formatDurationNs(row.average.lin_ns - row.average.bin_ns)}
                    </span>{" "}
                    = <strong>{formatNumber(kStarAvg)}</strong> kueri.
                  </>
                )}
              </GlassPopoverDescription>
              <GlassPopoverClose variant="solid">Tutup</GlassPopoverClose>
            </GlassPopoverContent>
          </GlassPopover>
        </div>
      </GlassCard>

      {/* Poin Penjelasan Presentasi (GlassAccordion tiles) */}
      <div data-glass-skip="" className="shrink-0">
      <GlassAccordion variant="tiles" tempo="quick">
        <GlassAccordionItem value="best">
          <GlassAccordionTrigger>
            Mengapa Best Case kedua algoritma tepat 1 langkah?
          </GlassAccordionTrigger>
          <GlassAccordionContent>
            Linear Search menemukan <span className="font-mono">PRT</span> di
            indeks 0 langsung pada iterasi pertama. Binary Search langsung cocok
            ketika target berada tepat di titik tengah awal{" "}
            <span className="font-mono">(n − 1) / 2</span>, sehingga keduanya
            berkompleksitas O(1).
          </GlassAccordionContent>
        </GlassAccordionItem>

        <GlassAccordionItem value="cache">
          <GlassAccordionTrigger>
            Mengapa waktu Linear melonjak tajam di atas 20.000 baris?
          </GlassAccordionTrigger>
          <GlassAccordionContent>
            Selain jumlah perbandingan yang tumbuh linear O(n), di atas 20.000
            struct <span className="font-mono">Reservasi</span> tidak lagi muat
            di cache L1/L2 CPU sehingga terjadi antrean memori CPU (cache miss).
          </GlassAccordionContent>
        </GlassAccordionItem>

        <GlassAccordionItem value="when">
          <GlassAccordionTrigger>
            Kapan memilih masing-masing strategi?
          </GlassAccordionTrigger>
          <GlassAccordionContent>
            Gunakan <strong>Linear Search</strong> untuk data dinamis dengan
            pencarian sedikit (k &lt; k*). Gunakan{" "}
            <strong>Binary Search + Urutkan Awal</strong> pada sistem banyak
            pencarian di mana data diurutkan sekali lalu dicari ribuan kali.
          </GlassAccordionContent>
        </GlassAccordionItem>
      </GlassAccordion>
      </div>
    </section>
  );

  const rightPane = (
    <section className="panel-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
      <header className="thin-scroll flex items-center justify-between gap-2 overflow-x-auto border-b border-[var(--border-hairline)] px-4 py-2.5">
        <GlassTabs<string>
          aria-label="Pilih file kode inti C++"
          size="sm"
          value={selectedFile}
          onValueChange={setSelectedFile}
          options={
            coreFiles.length > 0
              ? coreFiles.map((f) => ({ value: f.name, label: f.name }))
              : [
                  { value: "LinearSearch.h", label: "LinearSearch.h" },
                  { value: "BinarySearch.h", label: "BinarySearch.h" },
                ]
          }
        />
      </header>

      {activeFile && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-code)] px-4 py-2 text-xs">
          <span className="min-w-0 flex-1 truncate text-[var(--text-secondary)]">
            {activeFile.description}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {activeFile.lineCount} baris
            </span>

            <GlassDialog>
              <GlassTooltip label="Buka layar penuh untuk presentasi" side="bottom">
                <GlassDialogTrigger
                  size="sm"
                  material="clear"
                  icon={<HugeiconsIcon icon={Maximize01Icon} />}
                  iconPosition="start"
                >
                  Presentasi
                </GlassDialogTrigger>
              </GlassTooltip>

              <GlassDialogContent className="w-[min(92vw,58rem)]! max-w-[58rem]! p-5!">
                <GlassDialogTitle>
                  src/inti_algoritma/{activeFile.name}
                </GlassDialogTitle>
                <GlassDialogDescription>
                  {activeFile.title} · {activeFile.description}
                </GlassDialogDescription>
                <div
                  data-glass-skip=""
                  className="selectable-code thin-scroll max-h-[62dvh] min-h-0 overflow-auto rounded-2xl border border-black/10 bg-white/92 p-4 font-mono text-[13.5px] leading-6 text-slate-900 dark:border-white/15 dark:bg-slate-950/90 dark:text-slate-100"
                >
                  {highlightedFileLines.map((tokens, idx) => (
                    <div key={idx} className="flex items-baseline gap-3 py-0.5">
                      <span className="w-7 shrink-0 text-right text-xs text-slate-400 select-none">
                        {idx + 1}
                      </span>
                      <span className="whitespace-pre">
                        {tokens}
                      </span>
                    </div>
                  ))}
                </div>
                <GlassDialogFooter>
                  <GlassDialogClose onClick={() => void handleCopyCode()}>
                    Salin Kode
                  </GlassDialogClose>
                  <GlassDialogClose variant="solid">Tutup</GlassDialogClose>
                </GlassDialogFooter>
              </GlassDialogContent>
            </GlassDialog>

            <GlassButton
              size="sm"
              material="clear"
              icon={<HugeiconsIcon icon={copied ? Tick01Icon : Copy01Icon} />}
              iconPosition="start"
              onClick={() => void handleCopyCode()}
            >
              {copied ? "Tersalin" : "Salin Kode"}
            </GlassButton>
          </div>
        </div>
      )}

      <div
        data-glass-skip=""
        className="selectable-code thin-scroll min-h-0 flex-1 overflow-auto bg-[var(--surface-code)] py-2.5 font-mono text-[12px] leading-5"
      >
        {highlightedFileLines.map((tokens, idx) => (
          <div
            key={idx}
            className="flex items-baseline gap-3 px-4 py-0.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
          >
            <span className="w-7 shrink-0 text-right text-[11px] text-[var(--text-muted)] select-none">
              {idx + 1}
            </span>
            <span className="whitespace-pre">{tokens}</span>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 py-4 sm:px-6 lg:overflow-hidden">
      <GlassResizableSplit
        autoSaveId="adr-split-v1"
        defaultLeft={50}
        minLeft={34}
        minRight={34}
        leftAriaLabel="Ubah lebar panel Mini ADR dan Kode Inti C++"
        left={leftPane}
        right={rightPane}
      />
    </div>
  );
}
