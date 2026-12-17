import { Button } from "@ui-sdk/react/button";
import { useState } from "react";

import { GlassTooltip } from "@/components/glass-extras/GlassTooltip";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import {
  GlassButton,
  GlassCard,
  GlassSlideToConfirm,
  GlassTabs,
} from "@/components/liquid-glass";
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover";
import { toast } from "@/components/liquid-glass/glass-toast";
import {
  DATASET_ROWS,
  formatDurationNs,
  formatNumber,
  formatSpeedup,
  MAX_N_SIZE,
} from "@/lib/api";
import type { BenchmarkResponse, BenchmarkRow, CaseMetric } from "@/lib/types";

interface GrafikViewProps {
  soal45Bench: BenchmarkResponse | null;
  fullBench: BenchmarkResponse | null;
  customBench: BenchmarkResponse | null;
  customSizes: number[];
  loading: boolean;
  customLoading: boolean;
  onRunCustomBenchmark: (sizes: number[]) => Promise<void>;
  onExportCharts: (scale: ScaleMode) => Promise<void>;
}

const DEFAULT_CUSTOM_SIZES = [100, 1000, 10000, 50000, 200000];

type ScaleMode = "soal45" | "full" | "custom";
type CaseKey = "best" | "average" | "worst";

interface MetricChartProps {
  title: string;
  subtitle: string;
  rows: BenchmarkRow[];
  linValues: number[];
  binValues: number[];
  formatValue: (v: number) => string;
  unitLabel: string;
}

function InteractiveLineChart({
  title,
  subtitle,
  rows,
  linValues,
  binValues,
  formatValue,
  unitLabel,
}: MetricChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const w = 540;
  const h = 230;
  const padL = 54;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const rawMax = Math.max(...linValues, ...binValues, 1);
  const yMax = rawMax * 1.15;

  const getX = (idx: number) =>
    rows.length <= 1
      ? padL + plotW / 2
      : padL + (idx / (rows.length - 1)) * plotW;

  const getY = (val: number) => padT + plotH - (val / yMax) * plotH;

  const linPath = linValues
    .map(
      (v, i) =>
        `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(v).toFixed(1)}`
    )
    .join(" ");
  const binPath = binValues
    .map(
      (v, i) =>
        `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(v).toFixed(1)}`
    )
    .join(" ");

  const hoveredRow = hoverIdx !== null ? rows[hoverIdx] : null;

  return (
    <div className="panel-surface relative flex flex-col rounded-2xl p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-[var(--text-muted)]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium">
          <span className="flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: "var(--coral)" }}
            />
            Linear
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: "var(--teal)" }}
            />
            Binary
          </span>
        </div>
      </div>

      <div className="relative w-full">
        <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full overflow-visible">
          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const gy = padT + plotH - r * plotH;
            const labelVal = yMax * r;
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
                  {labelVal >= 1000
                    ? `${(labelVal / 1000).toFixed(labelVal >= 10000 ? 0 : 1)}k`
                    : labelVal >= 10
                    ? Math.round(labelVal)
                    : labelVal.toFixed(1)}
                </text>
              </g>
            );
          })}

          <text
            x={padL}
            y={12}
            className="fill-[var(--text-muted)] font-mono text-[10px]"
          >
            ({unitLabel})
          </text>

          {rows.map((r, idx) => {
            const px = getX(idx);
            const label =
              r.n >= 10000 ? `${Math.round(r.n / 1000)}k` : formatNumber(r.n);
            return (
              <g key={r.n}>
                <text
                  x={px}
                  y={padT + plotH + 17}
                  textAnchor="middle"
                  className="fill-[var(--text-muted)] font-mono text-[10px]"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {hoverIdx !== null && (
            <line
              x1={getX(hoverIdx)}
              y1={padT}
              x2={getX(hoverIdx)}
              y2={padT + plotH}
              stroke="var(--amber)"
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />
          )}

          {linPath && (
            <path
              d={linPath}
              fill="none"
              stroke="var(--coral)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {binPath && (
            <path
              d={binPath}
              fill="none"
              stroke="var(--teal)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {rows.map((r, idx) => {
            const px = getX(idx);
            const pyL = getY(linValues[idx]);
            const pyB = getY(binValues[idx]);
            const active = hoverIdx === idx;
            return (
              <g key={`pts-${r.n}`}>
                <circle
                  cx={px}
                  cy={pyL}
                  r={active ? 5.5 : 3.5}
                  fill="var(--surface-elevated)"
                  stroke="var(--coral)"
                  strokeWidth={2.2}
                />
                <circle
                  cx={px}
                  cy={pyB}
                  r={active ? 5.5 : 3.5}
                  fill="var(--surface-elevated)"
                  stroke="var(--teal)"
                  strokeWidth={2.2}
                />
                <rect
                  x={px - plotW / (Math.max(rows.length, 2) * 2)}
                  y={padT}
                  width={plotW / Math.max(rows.length, 2)}
                  height={plotH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              </g>
            );
          })}
        </svg>

        {hoveredRow && hoverIdx !== null && (
          <GlassCard
            tint={0.8}
            blur={6}
            className="pointer-events-none absolute top-1 right-2 rounded-xl px-3 py-2 text-[11px]"
          >
            <div className="relative z-10">
              <div className="font-mono font-bold">
                n = {formatNumber(hoveredRow.n)}
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <span style={{ color: "var(--coral)" }}>Linear:</span>
                <span className="font-mono font-semibold">
                  {formatValue(linValues[hoverIdx])}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span style={{ color: "var(--teal)" }}>Binary:</span>
                <span className="font-mono font-semibold">
                  {formatValue(binValues[hoverIdx])}
                </span>
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
}

export function GrafikView({
  soal45Bench,
  fullBench,
  customBench,
  customSizes,
  loading,
  customLoading,
  onRunCustomBenchmark,
  onExportCharts,
}: GrafikViewProps) {
  const [scale, setScale] = useState<ScaleMode>("soal45");
  const [caseKey, setCaseKey] = useState<CaseKey>("average");
  const [customDraft, setCustomDraft] = useState("");
  const [customInvalid, setCustomInvalid] = useState(false);

  const activeBench =
    scale === "soal45"
      ? soal45Bench
      : scale === "full"
        ? fullBench
        : customBench;
  const rows = activeBench?.rows ?? [];
  const activeLoading = scale === "custom" ? customLoading : loading;

  const commitAddSize = (candidateN: number): boolean => {
    if (
      !Number.isFinite(candidateN) ||
      candidateN < 1 ||
      candidateN > MAX_N_SIZE
    ) {
      setCustomInvalid(true);
      toast.error(
        `Masukkan nilai n antara 1 sampai ${formatNumber(MAX_N_SIZE)}`
      );
      return false;
    }
    const cleanN = Math.round(candidateN);
    if (customSizes.includes(cleanN)) {
      toast.info(`Ukuran n = ${formatNumber(cleanN)} sudah ada di daftar`);
      return false;
    }
    if (customSizes.length >= 15) {
      toast.error("Maksimal 15 titik uji pada mode Kustom");
      return false;
    }
    const next = [...customSizes, cleanN].sort((a, b) => a - b);
    void onRunCustomBenchmark(next);
    return true;
  };

  const handleCommitDraft = () => {
    const digits = customDraft.replace(/[^0-9]/g, "");
    if (!digits) {
      setCustomInvalid(true);
      toast.info("Ketik angka n terlebih dahulu lalu tekan Enter");
      return;
    }
    if (commitAddSize(Number(digits))) {
      setCustomDraft("");
      setCustomInvalid(false);
    }
  };

  const handleRemoveSize = (targetN: number) => {
    if (customSizes.length <= 1) {
      toast.info("Minimal 1 titik uji harus dipertahankan");
      return;
    }
    const next = customSizes.filter((s) => s !== targetN);
    void onRunCustomBenchmark(next);
  };

  const maxNs = rows.reduce((acc, r) => {
    const m = r[caseKey] as CaseMetric;
    return Math.max(acc, m.lin_ns, m.bin_ns);
  }, 1);
  const useUs = maxNs >= 1_000;
  const timeScale = useUs ? 1_000 : 1;
  const timeUnit = useUs ? "µs" : "ns";

  const linTimeScaled = rows.map(
    (r) => (r[caseKey] as CaseMetric).lin_ns / timeScale
  );
  const binTimeScaled = rows.map(
    (r) => (r[caseKey] as CaseMetric).bin_ns / timeScale
  );
  const linSteps = rows.map((r) => (r[caseKey] as CaseMetric).lin_steps);
  const binSteps = rows.map((r) => (r[caseKey] as CaseMetric).bin_steps);

  return (
    <div className="thin-scroll flex h-full min-h-0 flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-6 [scrollbar-gutter:stable]">
      {/* Bar Kontrol: tinggi seragam 40 px (GlassTabs size="md" + GlassSlideToConfirm size="sm") */}
      <section className="panel-surface flex shrink-0 flex-wrap items-center gap-2.5 rounded-2xl px-4 py-2.5">
        <GlassTabs<ScaleMode>
          aria-label="Pilih skala ukuran dataset"
          size="md"
          value={scale}
          onValueChange={setScale}
          options={[
            { value: "soal45", label: "Soal 45" },
            { value: "full", label: "Skala Penuh" },
            { value: "custom", label: "Kustom" },
          ]}
        />

        <GlassTabs<CaseKey>
          aria-label="Pilih skenario pengujian"
          size="md"
          value={caseKey}
          onValueChange={setCaseKey}
          options={[
            { value: "best", label: "Best" },
            { value: "average", label: "Average" },
            { value: "worst", label: "Worst" },
          ]}
        />

        <div className="ml-auto w-full sm:w-64">
          <GlassTooltip
            label={
              scale === "custom"
                ? "Geser ke kanan (atau tekan End) untuk simpan 2 grafik PNG mode Kustom"
                : "Geser ke kanan (atau tekan End) untuk simpan 3 grafik PNG standar"
            }
            side="bottom"
          >
            <div>
              <GlassSlideToConfirm
                size="sm"
                hint
                fillClassName="bg-teal-600 text-white"
                pendingLabel="Menyimpan..."
                successLabel={
                  scale === "custom" ? "2 PNG Tersimpan" : "3 PNG Tersimpan"
                }
                errorLabel="Gagal ekspor"
                resetAfter={2400}
                onConfirm={() => onExportCharts(scale)}
              >
                {scale === "custom" ? "Geser ekspor 2 PNG" : "Geser ekspor 3 PNG"}
              </GlassSlideToConfirm>
            </div>
          </GlassTooltip>
        </div>
      </section>

      {scale === "custom" && (
        <section className="flex shrink-0 flex-wrap items-center gap-2 px-0.5">
          <GlassInput
            size="md"
            inputMode="numeric"
            start="n ="
            end="baris"
            clearable
            clearLabel="Bersihkan"
            aria-label="Tambah ukuran n titik uji kustom"
            aria-invalid={customInvalid || undefined}
            placeholder="cth. 75000"
            disabled={customLoading}
            value={customDraft}
            onValueChange={(v) => {
              setCustomDraft(v.replace(/[^0-9]/g, ""));
              if (customInvalid) setCustomInvalid(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleCommitDraft();
              }
            }}
            className="w-full sm:w-52"
          />

          <GlassButton
            size="md"
            material="tinted"
            disabled={customLoading}
            onClick={handleCommitDraft}
            className="w-[128px] bg-slate-900 text-white dark:bg-white dark:text-slate-950"
          >
            {customLoading ? "Menguji..." : "Tambah & Uji"}
          </GlassButton>

          <GlassButton
            size="md"
            material="clear"
            disabled={customLoading}
            onClick={() => void onRunCustomBenchmark(DEFAULT_CUSTOM_SIZES)}
          >
            Reset
          </GlassButton>

          <GlassPopover from="top" tempo="quick">
            <GlassPopoverTrigger
              disabled={customLoading}
              className="h-10! px-4! text-sm!"
            >
              {`Titik Uji (${customSizes.length}/15)`}
            </GlassPopoverTrigger>
            <GlassPopoverContent
              over="edge"
              side="bottom"
              align="end"
              className="w-72!"
            >
              <GlassPopoverTitle>
                Titik Uji Kustom ({customSizes.length}/15)
              </GlassPopoverTitle>
              <div className="flex flex-wrap gap-1.5 py-1">
                {customSizes.map((n) => {
                  const extended = n > DATASET_ROWS;
                  const canRemove = customSizes.length > 1 && !customLoading;
                  return (
                    <span
                      key={n}
                      className={`inline-flex items-center gap-1.5 rounded-full border py-1 pr-1.5 pl-2.5 font-mono text-xs tabular-nums ${
                        extended
                          ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-200"
                          : "border-current/[0.1] bg-current/[0.05]"
                      }`}
                    >
                      {extended && (
                        <span
                          aria-hidden
                          className="size-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400"
                        />
                      )}
                      <span className="font-semibold">{formatNumber(n)}</span>
                      <Button
                        type="button"
                        disabled={!canRemove}
                        aria-label={`Hapus titik uji n = ${formatNumber(n)}`}
                        onClick={() => handleRemoveSize(n)}
                        className="inline-flex size-4 items-center justify-center rounded-full text-[11px] leading-none opacity-60 transition-opacity hover:bg-current/12 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-25"
                      >
                        ×
                      </Button>
                    </span>
                  );
                })}
              </div>
              {customSizes.some((n) => n > DATASET_ROWS) && (
                <p className="text-[11px] leading-snug opacity-70">
                  <span className="mr-1.5 inline-block size-1.5 rounded-full bg-amber-500 align-middle dark:bg-amber-400" />
                  n &gt; {formatNumber(DATASET_ROWS)} diperluas dari dataset asli.
                </p>
              )}
              <GlassPopoverClose variant="solid">Tutup</GlassPopoverClose>
            </GlassPopoverContent>
          </GlassPopover>
        </section>
      )}

      {activeLoading && rows.length === 0 ? (
        <div className="panel-surface flex flex-1 items-center justify-center rounded-2xl p-8 text-sm text-[var(--text-muted)]">
          Menjalankan benchmark C++ pada seluruh ukuran uji...
        </div>
      ) : !activeLoading && rows.length === 0 ? (
        <div className="panel-surface flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl p-8 text-sm text-[var(--text-muted)]">
          <span>Data benchmark tidak tersedia.</span>
          {scale === "custom" && (
            <GlassButton
              size="sm"
              material="clear"
              onClick={() => void onRunCustomBenchmark(customSizes)}
            >
              Muat Ulang
            </GlassButton>
          )}
        </div>
      ) : (
        <>
          <section className="grid shrink-0 grid-cols-1 gap-3 lg:grid-cols-2">
            <InteractiveLineChart
              title="Running Time vs Ukuran Data (n)"
              subtitle="Waktu eksekusi murni (std::chrono)"
              rows={rows}
              linValues={linTimeScaled}
              binValues={binTimeScaled}
              unitLabel={timeUnit}
              formatValue={(v) => `${v.toFixed(v >= 100 ? 1 : 2)} ${timeUnit}`}
            />

            <InteractiveLineChart
              title="Jumlah Perbandingan vs Ukuran Data (n)"
              subtitle="Perbandingan O(n) vs O(log n)"
              rows={rows}
              linValues={linSteps}
              binValues={binSteps}
              unitLabel="langkah"
              formatValue={(v) => `${formatNumber(v, 1)} langkah`}
            />
          </section>

          <section className="panel-surface flex shrink-0 flex-col overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-2.5">
              <h2 className="text-sm font-semibold">
                Tabel Pengukuran (
                {scale === "soal45"
                  ? "Soal 45"
                  : scale === "full"
                    ? "Skala Penuh"
                    : "Kustom"}
                )
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                {customLoading && scale === "custom"
                  ? "Memperbarui data kustom..."
                  : "MergeSort = pengurutan awal O(n log n)"}
              </span>
            </div>

            <div className="thin-scroll overflow-x-auto">
              <table data-glass-skip="" className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[var(--surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr className="border-b border-[var(--border-hairline)]">
                    <th className="px-4 py-2.5 font-medium">Ukuran n</th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      Negara Unik
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      MergeSort Awal
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      Linear (Langkah / Waktu)
                    </th>
                    <th className="px-3 py-2.5 font-medium text-right">
                      Binary (Langkah / Waktu)
                    </th>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Rasio Waktu
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] font-mono tabular-nums">
                  {rows.map((r) => {
                    const m = r[caseKey] as CaseMetric;
                    return (
                      <tr key={r.n} className="hover:bg-[var(--surface-subtle)]">
                        <td className="px-4 py-2 font-semibold">
                          <div className="flex items-center gap-1.5">
                            <span>{formatNumber(r.n)}</span>
                            {(r.bootstrapped || r.n > DATASET_ROWS) && (
                              <span className="inline-flex shrink-0 items-center rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 font-sans text-[10px] font-semibold text-amber-700 dark:border-amber-400/35 dark:bg-amber-400/14 dark:text-amber-300">
                                Diperluas
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                          {r.unique_countries}
                        </td>
                        <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                          {formatDurationNs(r.sort_time_ns)}
                        </td>
                        <td
                          className="px-3 py-2 text-right"
                          style={{ color: "var(--coral)" }}
                        >
                          {formatNumber(m.lin_steps, 1)} ·{" "}
                          {formatDurationNs(m.lin_ns)}
                        </td>
                        <td
                          className="px-3 py-2 text-right"
                          style={{ color: "var(--teal)" }}
                        >
                          {formatNumber(m.bin_steps, 1)} ·{" "}
                          {formatDurationNs(m.bin_ns)}
                        </td>
                        <td className="px-4 py-2 text-right font-semibold">
                          {formatSpeedup(m.lin_ns, m.bin_ns)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
