import {
  AlertCircleIcon,
  Bookmark01Icon,
  InformationCircleIcon,
  PlayIcon,
  StarIcon,
  ZapIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import NumberFlow from "@number-flow/react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useEffect, useMemo, useState } from "react";

import { GlassMeter } from "@/components/glass-extras/GlassProgress";
import { GlassTooltip } from "@/components/glass-extras/GlassTooltip";
import {
  GlassActionButton,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassLens,
} from "@/components/liquid-glass";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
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
import {
  GlassSearch,
  type GlassSearchLayer,
} from "@/components/liquid-glass/glass-search";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { toast } from "@/components/liquid-glass/glass-toast";
import {
  DATASET_ROWS,
  formatDurationNs,
  formatNumber,
  formatSpeedup,
  MAX_N_SIZE,
} from "@/lib/api";
import type {
  InfoResponse,
  Reservasi,
  SearchMode,
  SearchResponse,
} from "@/lib/types";

interface CariViewProps {
  info: InfoResponse | null;
  countryInput: string;
  onCountryInputChange: (next: string) => void;
  nSize: number;
  onNSizeChange: (next: number) => void;
  mode: SearchMode;
  onModeChange: (next: SearchMode) => void;
  searchResult: SearchResponse | null;
  loading: boolean;
  onRunSearch: (
    overrideCountry?: string,
    overrideN?: number,
    overrideMode?: SearchMode
  ) => Promise<void>;
  onLaunchSimulation: (anchorEl: HTMLElement | null) => void;
}

const MODE_OPTIONS = [
  { value: "both", label: "Bandingkan Keduanya" },
  { value: "linear", label: "Hanya Linear Search" },
  { value: "binary", label: "Hanya Binary Search" },
];

export function CariView({
  info,
  countryInput,
  onCountryInputChange,
  nSize,
  onNSizeChange,
  mode,
  onModeChange,
  searchResult,
  loading,
  onRunSearch,
  onLaunchSimulation,
}: CariViewProps) {
  const [actionResetKey, setActionResetKey] = useState(0);
  const [selectedRow, setSelectedRow] = useState<Reservasi | null>(null);
  const [nDraft, setNDraft] = useState(String(nSize));
  const [nInvalid, setNInvalid] = useState(false);

  useEffect(() => {
    setNDraft(String(nSize));
    setNInvalid(false);
  }, [nSize]);

  const validateAndCommitN = (raw?: string): number | null => {
    const cleaned = (raw ?? nDraft).replace(/[^0-9]/g, "");
    const parsed = Number(cleaned);
    if (
      !cleaned ||
      !Number.isFinite(parsed) ||
      parsed < 1 ||
      parsed > MAX_N_SIZE
    ) {
      setNInvalid(true);
      toast.error(
        `Masukkan nilai n antara 1 sampai ${formatNumber(MAX_N_SIZE)}`
      );
      return null;
    }
    const whole = Math.round(parsed);
    setNInvalid(false);
    setNDraft(String(whole));
    onNSizeChange(whole);
    return whole;
  };

  const linear = searchResult?.linear ?? null;
  const binary = searchResult?.binary ?? null;
  const topCountries = info?.top_countries.slice(0, 7) ?? [];
  const maxCountryCount = topCountries.length > 0 ? topCountries[0].count : 1;

  const searchLayers = useMemo<GlassSearchLayer[]>(() => {
    const popularItems = (info?.top_countries.slice(0, 8) ?? [
      { code: "PRT", count: 48590 },
      { code: "GBR", count: 12129 },
      { code: "FRA", count: 10415 },
      { code: "ESP", count: 8568 },
    ]).map((c, idx) => ({
      value: c.code,
      label: c.code,
      description:
        idx === 0
          ? `Baris ke-1 (Best Case) · ${formatNumber(c.count)} tamu`
          : `${formatNumber(c.count)} reservasi`,
      keywords: [c.code.toLowerCase(), idx === 0 ? "best awal" : "ramai"],
    }));

    return [
      {
        value: "populer",
        label: "Populer",
        icon: <HugeiconsIcon icon={StarIcon} />,
        items: popularItems,
        search: async (q) => {
          const clean = q.trim().toUpperCase().replace(/[^A-Z]/g, "");
          if (clean.length < 2 || clean.length > 4) return [];
          const exists = popularItems.some((item) => item.value === clean);
          if (exists) return [];
          return [
            {
              value: clean,
              label: clean,
              description: `Cari kode negara "${clean}" di dataset`,
              keywords: [clean.toLowerCase()],
            },
          ];
        },
      },
      {
        value: "tengah",
        label: "Tengah",
        icon: <HugeiconsIcon icon={ZapIcon} />,
        items: [
          {
            value: "BWA",
            label: "BWA",
            description: "Indeks tengah n=1.000 (497 vs 10 langkah)",
            keywords: ["dramatis", "tengah", "simulasi"],
          },
          {
            value: "BRA",
            label: "BRA",
            description: "2.224 reservasi · Brasil",
            keywords: ["brasil"],
          },
          {
            value: "USA",
            label: "USA",
            description: "2.097 reservasi · Amerika Serikat",
            keywords: ["usa", "amerika"],
          },
          {
            value: "CHE",
            label: "CHE",
            description: "1.730 reservasi · Swiss",
            keywords: ["swiss"],
          },
        ],
      },
      {
        value: "langka",
        label: "Langka",
        icon: <HugeiconsIcon icon={Bookmark01Icon} />,
        items: [
          {
            value: "KIR",
            label: "KIR",
            description: "Hanya 1 tamu di seluruh 119.390 baris",
            keywords: ["langka", "jarang"],
          },
          {
            value: "SLE",
            label: "SLE",
            description: "Hanya 1 reservasi",
            keywords: ["langka"],
          },
          {
            value: "SDN",
            label: "SDN",
            description: "Hanya 1 reservasi",
            keywords: ["langka"],
          },
        ],
      },
      {
        value: "terburuk",
        label: "Worst",
        icon: <HugeiconsIcon icon={AlertCircleIcon} />,
        items: [
          {
            value: "ZZZ",
            label: "ZZZ",
            description: "Tidak ada di data — Worst Case O(n)",
            keywords: ["kosong", "worst", "terburuk"],
          },
          {
            value: "XXX",
            label: "XXX",
            description: "Tidak ada di data — Worst Case O(n)",
            keywords: ["kosong", "worst"],
          },
        ],
      },
    ];
  }, [info]);

  const triggerPreset = async (code: string) => {
    onCountryInputChange(code);
    setActionResetKey((k) => k + 1);
    await onRunSearch(code, nSize, mode);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-6 lg:overflow-hidden">
      {/* Baris kontrol utama — seluruh kontrol berada pada tinggi seragam 48 px */}
      <section className="panel-surface relative z-20 flex flex-col gap-2 rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <GlassSearch
            label="Cari kode negara tamu"
            placeholder="Cari negara..."
            empty="Ketik 2–3 huruf kode negara lalu pilih untuk mencari"
            layersAfter={120}
            tempo="quick"
            layers={searchLayers}
            className="w-full sm:w-80"
            onQueryChange={(q) => {
              const cleaned = q.trim().toUpperCase();
              if (cleaned) onCountryInputChange(cleaned);
            }}
            onAction={async (item) => {
              onCountryInputChange(item.value);
              setActionResetKey((k) => k + 1);
              await onRunSearch(item.value, nSize, mode);
            }}
          />

          <GlassSelect
            label=""
            aria-label="Pilih metode pencarian"
            options={MODE_OPTIONS}
            value={mode}
            onValueChange={(val) => {
              const next = (val as SearchMode) || "both";
              onModeChange(next);
              void onRunSearch(countryInput, nSize, next);
            }}
            className="w-full gap-0! [&>*:first-child:empty]:hidden sm:w-56"
          />

          <GlassInput
            size="lg"
            clearable={true}
            clearLabel="Bersihkan"
            aria-label="Input jumlah data n bebas"
            inputMode="numeric"
            start="n ="
            end="baris"
            aria-invalid={nInvalid || undefined}
            value={nDraft}
            onValueChange={(val) => {
              const digitsOnly = val.replace(/[^0-9]/g, "");
              setNDraft(digitsOnly);
              if (nInvalid) setNInvalid(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const validN = validateAndCommitN();
                if (validN !== null) {
                  setActionResetKey((k) => k + 1);
                  void onRunSearch(countryInput, validN, mode);
                }
              }
            }}
            onBlur={() => {
              const parsed = Number(nDraft);
              if (
                nDraft &&
                Number.isFinite(parsed) &&
                parsed >= 1 &&
                parsed <= MAX_N_SIZE &&
                parsed !== nSize
              ) {
                onNSizeChange(Math.round(parsed));
              }
            }}
            className="w-full sm:w-56"
          />

          <GlassActionButton
            size="lg"
            material="tinted"
            resetKey={actionResetKey}
            resetAfter={1100}
            pendingLabel="Mencari"
            successLabel="Siap"
            onAction={async () => {
              const validN = validateAndCommitN();
              if (validN === null) return;
              await onRunSearch(countryInput, validN, mode);
            }}
            className="bg-slate-900 text-white dark:bg-white dark:text-slate-950"
          >
            Cari Tamu
          </GlassActionButton>

          <GlassTooltip label="Putar visualisasi Live Tracer" side="bottom">
            <GlassButton
              size="lg"
              material="clear"
              icon={<HugeiconsIcon icon={PlayIcon} />}
              iconPosition="start"
              onClick={(e) => {
                onLaunchSimulation(e.currentTarget);
              }}
              className="ml-auto"
            >
              Simulasi
            </GlassButton>
          </GlassTooltip>
        </div>

        {/* Status target aktif + indikator Data Diperluas */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Target:{" "}
              <strong className="font-mono text-[var(--text-primary)]">
                {searchResult?.target ?? countryInput}
              </strong>{" "}
              pada{" "}
              <strong className="font-mono text-[var(--text-primary)]">
                {formatNumber(searchResult?.n ?? nSize)}
              </strong>{" "}
              baris
            </span>

            {(searchResult?.bootstrapped ||
              (searchResult?.n ?? nSize) > DATASET_ROWS) && (
              <GlassTooltip
                label={`n melebihi ${formatNumber(DATASET_ROWS)} baris asli, sehingga data diulang melingkar`}
                side="bottom"
              >
                <span>
                  <GlassBadge
                    speed={0}
                    className="w-auto! bg-amber-500 px-2.5 text-[11px]! text-white"
                  >
                    Data Diperluas
                  </GlassBadge>
                </span>
              </GlassTooltip>
            )}
          </div>
          <span className="hidden text-[11px] sm:inline">
            Klik baris tabel untuk detail reservasi
          </span>
        </div>
      </section>

      {/* 3 Kartu KPI Berbingkai Kaca Cair (GlassCard + GlassBadge) */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <GlassCard
          tint={0.78}
          blur={4}
          className="relative rounded-2xl p-4"
        >
          <div className="relative z-10 flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Hasil Kecocokan</span>
            <GlassBadge
              speed={0}
              className={
                loading
                  ? "bg-slate-500 text-white"
                  : searchResult?.total_matches
                  ? "bg-emerald-600 text-white"
                  : "bg-amber-600 text-white"
              }
            >
              {loading
                ? "Memuat"
                : searchResult?.total_matches
                ? "Ketemu"
                : "Kosong"}
            </GlassBadge>
          </div>
          <div className="relative z-10 mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
              <NumberFlow value={searchResult?.total_matches ?? 0} />
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              cocok dari{" "}
              <span className="font-mono font-semibold">
                {formatNumber(searchResult?.n ?? nSize)}
              </span>{" "}
              baris
            </span>
          </div>
          <p className="relative z-10 mt-1.5 text-xs text-[var(--text-muted)]">
            Negara{" "}
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {searchResult?.target ?? countryInput}
            </span>
          </p>
        </GlassCard>

        <GlassCard
          tint={0.78}
          blur={4}
          className="relative rounded-2xl p-4"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
          >
            <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-rose-500/55 to-transparent" />
            <span
              className="absolute inset-0 opacity-90 dark:opacity-100"
              style={{
                background:
                  "radial-gradient(ellipse 68% 60% at 88% 4%, rgba(244,63,94,0.24) 0%, rgba(244,63,94,0.08) 46%, transparent 76%)",
              }}
            />
          </div>
          <div className="relative z-10 flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Linear Search (Iteratif)</span>
            <GlassBadge speed={0} className="bg-rose-600 text-white">
              O(n)
            </GlassBadge>
          </div>
          <div className="relative z-10 mt-2 flex items-baseline gap-2">
            <span
              className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
              style={{ color: "var(--coral)" }}
            >
              {linear ? <NumberFlow value={linear.steps} /> : "-"}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              langkah
            </span>
          </div>
          <p className="relative z-10 mt-1.5 text-xs text-[var(--text-muted)]">
            {linear ? (
              <>
                Waktu{" "}
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {formatDurationNs(linear.time_ns)}
                </span>{" "}
                ·{" "}
                {linear.found
                  ? `indeks #${linear.index}`
                  : "tidak ditemukan"}
              </>
            ) : (
              "Nonaktif pada mode ini"
            )}
          </p>
        </GlassCard>

        <GlassCard
          tint={0.78}
          blur={4}
          className="relative rounded-2xl p-4"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
          >
            <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-teal-500/55 to-transparent" />
            <span
              className="absolute inset-0 opacity-90 dark:opacity-100"
              style={{
                background:
                  "radial-gradient(ellipse 68% 60% at 88% 4%, rgba(20,184,166,0.24) 0%, rgba(20,184,166,0.08) 46%, transparent 76%)",
              }}
            />
          </div>
          <div className="relative z-10 flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>Binary Search (Rekursif)</span>
            <GlassBadge speed={0} className="bg-teal-600 text-white">
              log n
            </GlassBadge>
          </div>
          <div className="relative z-10 mt-2 flex items-baseline gap-2">
            <span
              className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
              style={{ color: "var(--teal)" }}
            >
              {binary ? <NumberFlow value={binary.steps} /> : "-"}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              langkah
            </span>
            {linear && binary && (
              <span className="ml-auto rounded-full bg-teal-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                {formatSpeedup(linear.steps, binary.steps)} lebih hemat
              </span>
            )}
          </div>
          <p className="relative z-10 mt-1.5 text-xs text-[var(--text-muted)]">
            {binary ? (
              <>
                Waktu{" "}
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  {formatDurationNs(binary.time_ns)}
                </span>{" "}
                · MergeSort{" "}
                <span className="font-mono">
                  {formatDurationNs(searchResult?.sort_time_ns ?? 0)}
                </span>
              </>
            ) : (
              "Nonaktif pada mode ini"
            )}
          </p>
        </GlassCard>
      </section>

      {/* Area detail 2 kolom: Tabel reservasi + Top 7 Negara & GlassPopover Strategy */}
      <section className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="panel-surface flex min-h-[260px] flex-col overflow-hidden rounded-2xl lg:col-span-7 lg:min-h-0">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold">Hasil Reservasi</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Maks. 50 sampel negara{" "}
                <span className="font-mono font-semibold">
                  {searchResult?.target ?? countryInput}
                </span>{" "}
                · klik baris untuk detail
              </p>
            </div>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {searchResult?.matches.length ?? 0} tampil
            </span>
          </div>

          <div className="thin-scroll min-h-0 flex-1 overflow-auto">
            {!searchResult || searchResult.matches.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Tidak ada tamu dengan kode negara "{searchResult?.target ?? countryInput}"
                </p>
                <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
                  Kondisi ini mewakili Worst Case: Linear Search harus memeriksa seluruh{" "}
                  {formatNumber(nSize)} baris, sedangkan Binary Search cukup melakukan{" "}
                  {binary?.steps ?? "-"} pembelahan.
                </p>
              </div>
            ) : (
              <table data-glass-skip="" className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[var(--surface-elevated)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <tr className="border-b border-[var(--border-hairline)]">
                    <th className="px-4 py-2.5 font-medium">Baris</th>
                    <th className="px-3 py-2.5 font-medium">Hotel</th>
                    <th className="px-3 py-2.5 font-medium">Kedatangan</th>
                    <th className="px-3 py-2.5 font-medium">Negara</th>
                    <th className="px-3 py-2.5 font-medium text-right">Tarif</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {searchResult.matches.map((row) => (
                    <tr
                      key={`${row.id_baris}-${row.month}-${row.adr}`}
                      onClick={() => setSelectedRow(row)}
                      className="cursor-pointer transition-colors hover:bg-[var(--surface-subtle)]"
                    >
                      <td className="px-4 py-2 font-mono text-[var(--text-muted)]">
                        {formatNumber(row.id_baris)}
                      </td>
                      <td className="px-3 py-2 font-medium">{row.hotel}</td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {row.month} {row.year}
                      </td>
                      <td className="px-3 py-2 font-mono font-semibold text-teal-700 dark:text-teal-300">
                        {row.country}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {row.adr}
                      </td>
                      <td className="px-4 py-2 text-[var(--text-secondary)]">
                        {row.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-col gap-2.5 lg:col-span-5">
          {/* Top 7 Negara berbingkai GlassCard + Vertical SegmentedControlIndicator + GlassMeter */}
          <GlassCard
            tint={0.78}
            blur={4}
            className="relative flex min-h-[320px] flex-1 flex-col rounded-2xl px-4 py-3 lg:min-h-0"
          >
            <div className="relative z-10 mb-1.5 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Top 7 Negara</h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {formatNumber(info?.total_rows ?? 119390)} reservasi ·{" "}
                  {info?.unique_countries ?? 178} negara
                </p>
              </div>
              <span className="font-mono text-[10.5px] font-medium text-[var(--text-muted)]">
                Klik untuk pilih
              </span>
            </div>

            {(() => {
              const activeTopCountry = topCountries.some(
                (c) => c.code === countryInput
              )
                ? countryInput
                : null;
              return (
                <div className="thin-scroll relative z-10 -mx-2.5 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-2.5 py-0.5">
                  <SegmentedControl<string>
                    orientation="vertical"
                    aria-label="Top 7 Negara"
                    value={activeTopCountry}
                    onValueChange={(nextCode) => {
                      if (nextCode) void triggerPreset(nextCode);
                    }}
                    data-glass-host=""
                    className="relative isolate flex shrink-0 flex-col gap-0.5 overflow-visible rounded-2xl bg-black/[0.035] p-1 dark:bg-white/[0.06]"
                  >
                    <GlassLens
                      value={activeTopCountry}
                      orientation="vertical"
                      bounce
                    />
                    {topCountries.map((item) => {
                      const selected = item.code === activeTopCountry;
                      return (
                        <SegmentedControlItem
                          key={item.code}
                          value={item.code}
                          aria-label={`${item.code}, ${formatNumber(item.count)} reservasi`}
                          className={`relative flex w-full cursor-pointer flex-col justify-center rounded-xl px-2.5 py-1 text-left outline-none select-none transition-colors duration-200 [[data-glass-moving]_&]:transition-none focus-visible:ring-2 focus-visible:ring-[#3291FF] ${
                            selected
                              ? "text-neutral-950 dark:text-white [[data-glass-traveling]_&]:text-neutral-600 dark:[[data-glass-traveling]_&]:text-neutral-300"
                              : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                          }`}
                        >
                          {selected && (
                            <span
                              aria-hidden
                              data-glass-highlight=""
                              className="absolute inset-0 rounded-xl bg-white shadow-xs [[data-glass-moving]_&]:opacity-0 dark:bg-neutral-700"
                            />
                          )}
                          <div className="relative z-20 flex w-full flex-col gap-0.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-semibold">
                                {item.code}
                              </span>
                              <span className="font-mono text-[11px] opacity-70 tabular-nums">
                                {formatNumber(item.count)}
                              </span>
                            </div>
                            <GlassMeter
                              value={item.count}
                              max={maxCountryCount}
                              tone={selected ? "teal" : "spectrum"}
                              size="sm"
                              aria-label={`Proporsi reservasi ${item.code}`}
                            />
                          </div>
                        </SegmentedControlItem>
                      );
                    })}
                  </SegmentedControl>
                </div>
              );
            })()}
          </GlassCard>

          {/* Ringkas + GlassPopover Strategy Pattern */}
          <div className="panel-surface flex shrink-0 items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
            <div className="min-w-0">
              <h2 className="text-xs font-semibold">
                Pola Strategy (C++)
              </h2>
              <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                MesinCari → StrategiCari::cari()
              </p>
            </div>

            <GlassPopover from="bottom" tempo="quick">
              <GlassPopoverTrigger className="px-4!">
                <HugeiconsIcon icon={InformationCircleIcon} />
                Info Pola
              </GlassPopoverTrigger>
              <GlassPopoverContent over="edge" side="top" className="w-80!">
                <GlassPopoverTitle>KontrakStrategi.h</GlassPopoverTitle>
                <GlassPopoverDescription>
                  Kelas <span className="font-mono font-semibold">MesinCari</span>{" "}
                  memanggil satu antarmuka{" "}
                  <span className="font-mono font-semibold">StrategiCari</span>{" "}
                  untuk menukar{" "}
                  <span className="font-mono font-semibold">LinearSearch</span> dan{" "}
                  <span className="font-mono font-semibold">BinarySearch</span> tanpa
                  mengubah pemanggil maupun stopwatch{" "}
                  <span className="font-mono">std::chrono</span>.
                </GlassPopoverDescription>
                <GlassPopoverClose variant="solid">Tutup</GlassPopoverClose>
              </GlassPopoverContent>
            </GlassPopover>
          </div>
        </div>
      </section>

      {/* Dialog Detail Baris Reservasi (GlassDialog) */}
      <GlassDialog
        open={Boolean(selectedRow)}
        onOpenChange={(open) => {
          if (!open) setSelectedRow(null);
        }}
      >
        <GlassDialogContent>
          <GlassDialogTitle>
            Reservasi #{selectedRow ? formatNumber(selectedRow.id_baris) : ""}
          </GlassDialogTitle>
          <GlassDialogDescription>
            Data reservasi tamu negara {selectedRow?.country}.
          </GlassDialogDescription>
          {selectedRow && (
            <div
              data-glass-skip=""
              className="grid grid-cols-2 gap-2.5 rounded-2xl bg-current/[0.05] p-3.5 text-xs"
            >
              <div>
                <div className="opacity-60">Hotel</div>
                <div className="font-semibold">{selectedRow.hotel}</div>
              </div>
              <div>
                <div className="opacity-60">Negara</div>
                <div className="font-mono font-bold">{selectedRow.country}</div>
              </div>
              <div>
                <div className="opacity-60">Kedatangan</div>
                <div className="font-semibold">
                  {selectedRow.month} {selectedRow.year}
                </div>
              </div>
              <div>
                <div className="opacity-60">Tarif Harian (ADR)</div>
                <div className="font-mono font-semibold">{selectedRow.adr}</div>
              </div>
              <div className="col-span-2">
                <div className="opacity-60">Status Reservasi</div>
                <div className="font-semibold">{selectedRow.status}</div>
              </div>
            </div>
          )}
          <GlassDialogFooter>
            <GlassDialogClose>Tutup</GlassDialogClose>
            <GlassDialogClose
              variant="solid"
              onClick={() => onLaunchSimulation(null)}
            >
              Simulasikan Pencarian
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>
    </div>
  );
}
