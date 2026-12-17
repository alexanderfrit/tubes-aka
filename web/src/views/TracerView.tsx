import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
  SlidersHorizontalIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import {
  Timeline,
  TimelineItem,
  TimelineMarker,
  TimelineTitle,
} from "@ui-sdk/react/timeline";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { GlassProgress } from "@/components/glass-extras/GlassProgress";
import { GlassResizableSplit } from "@/components/glass-extras/GlassResizableSplit";
import { GlassTooltip } from "@/components/glass-extras/GlassTooltip";
import {
  GlassBadge,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassButtonGroupText,
  GlassTabs,
} from "@/components/liquid-glass";
import { RangeSlider } from "@/components/liquid-glass/controls/RangeSlider";
import {
  GlassMenu,
  GlassMenuCheckboxItem,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import {
  BinarySpectrumArena,
  LinearSpectrumArena,
} from "@/components/tracer/OpticalTracerArena";
import { DATASET_ROWS, formatNumber } from "@/lib/api";
import { highlightCppLine } from "@/lib/cppHighlight";
import type {
  CoreFile,
  SearchMode,
  SearchResponse,
} from "@/lib/types";

interface TracerViewProps {
  searchResult: SearchResponse | null;
  coreFiles: CoreFile[];
  autoPlaySignal: number;
  isActive?: boolean;
  darkMode: boolean;
  onQuickPresetSearch: (
    country: string,
    n: number,
    mode?: SearchMode
  ) => Promise<void>;
}

type FocusMode = "split" | "linear" | "binary";
type SpeedPreset = "slow" | "normal" | "fast";

const SPEED_MS: Record<SpeedPreset, number> = {
  slow: 720,
  normal: 380,
  fast: 150,
};

const FOCUS_OPTIONS: { value: FocusMode; label: string }[] = [
  { value: "split", label: "Split" },
  { value: "linear", label: "Linear" },
  { value: "binary", label: "Binary" },
];

function getLinearActiveLines(
  matched: boolean,
  found: boolean,
  isLastFrame: boolean
): { primary: Set<number>; secondary: Set<number> } {
  if (matched) {
    return {
      primary: new Set([27, 28, 29]),
      secondary: new Set([26]),
    };
  }
  if (!found && isLastFrame) {
    return {
      primary: new Set([34]),
      secondary: new Set([22]),
    };
  }
  return {
    primary: new Set([26]),
    secondary: new Set([22, 23]),
  };
}

function getBinaryActiveLines(
  decision: string | undefined
): { primary: Set<number>; secondary: Set<number> } {
  if (!decision) {
    return { primary: new Set(), secondary: new Set() };
  }
  if (decision === "NOT_FOUND") {
    return {
      primary: new Set([17, 18]),
      secondary: new Set(),
    };
  }
  if (decision === "MATCH") {
    return {
      primary: new Set([26, 27]),
      secondary: new Set([22, 23]),
    };
  }
  if (decision === "LEFT") {
    return {
      primary: new Set([31, 32]),
      secondary: new Set([22, 23]),
    };
  }
  return {
    primary: new Set([36]),
    secondary: new Set([22, 23, 31]),
  };
}

interface TargetOptionsMenuProps {
  target: string;
  nTotal: number;
  bootstrapped: boolean;
  speed: SpeedPreset;
  onSpeedChange: (speed: SpeedPreset) => void;
  autoScroll: boolean;
  onAutoScrollChange: (enabled: boolean) => void;
  showCallStack: boolean;
  onShowCallStackChange: (enabled: boolean) => void;
  onQuickPresetSearch: (
    country: string,
    n: number,
    mode?: SearchMode
  ) => Promise<void>;
}

const TargetOptionsMenu = memo(function TargetOptionsMenu({
  target,
  nTotal,
  bootstrapped,
  speed,
  onSpeedChange,
  autoScroll,
  onAutoScrollChange,
  showCallStack,
  onShowCallStackChange,
  onQuickPresetSearch,
}: TargetOptionsMenuProps) {
  return (
    <GlassMenu tempo="quick">
      <GlassButtonGroup
        size="md"
        material="clear"
        aria-label="Target aktif dan menu pengaturan Tracer"
      >
        <GlassButtonGroupText className="gap-1.5 px-3 text-xs opacity-100!">
          <span className="text-[var(--text-muted)]">Target</span>
          <span className="font-mono font-bold text-[var(--text-primary)]">
            {target}
          </span>
          <span className="text-[var(--text-muted)]">·</span>
          <span className="font-mono text-[var(--text-secondary)]">
            {formatNumber(nTotal)} baris
          </span>
          {bootstrapped && (
            <GlassBadge
              speed={0}
              className="w-auto! bg-amber-500 px-2 text-[10.5px]! text-white"
            >
              Diperluas
            </GlassBadge>
          )}
        </GlassButtonGroupText>

        <GlassButtonGroupSeparator />

        <GlassMenuTrigger asChild>
          <GlassButtonGroupItem>
            <HugeiconsIcon icon={SlidersHorizontalIcon} />
            Opsi
          </GlassButtonGroupItem>
        </GlassMenuTrigger>
      </GlassButtonGroup>

      <GlassMenuContent>
        <GlassMenuGroup>
          <GlassMenuLabel>Skenario Uji</GlassMenuLabel>
          <GlassMenuRadioGroup
            value={target}
            onValueChange={(nextTarget) => {
              void onQuickPresetSearch(nextTarget, nTotal, "both");
            }}
          >
            <GlassMenuRadioItem value="BWA">
              BWA · Indeks Tengah
            </GlassMenuRadioItem>
            <GlassMenuRadioItem value="PRT">
              PRT · Awal (Best Case)
            </GlassMenuRadioItem>
            <GlassMenuRadioItem value="KIR">
              KIR · Langka (1 hasil)
            </GlassMenuRadioItem>
            <GlassMenuRadioItem value="ZZZ">
              ZZZ · Tidak Ada (Worst Case)
            </GlassMenuRadioItem>
          </GlassMenuRadioGroup>
        </GlassMenuGroup>

        <GlassMenuSeparator />

        <GlassMenuGroup>
          <GlassMenuLabel>Kecepatan</GlassMenuLabel>
          <GlassMenuRadioGroup
            value={speed}
            onValueChange={(v) => onSpeedChange(v as SpeedPreset)}
          >
            <GlassMenuRadioItem value="slow">0.5× Lambat</GlassMenuRadioItem>
            <GlassMenuRadioItem value="normal">1× Normal</GlassMenuRadioItem>
            <GlassMenuRadioItem value="fast">2× Cepat</GlassMenuRadioItem>
          </GlassMenuRadioGroup>
        </GlassMenuGroup>

        <GlassMenuSeparator />

        <GlassMenuGroup>
          <GlassMenuLabel>Tampilan</GlassMenuLabel>
          <GlassMenuCheckboxItem
            value="autoscroll"
            checked={autoScroll}
            onCheckedChange={onAutoScrollChange}
          >
            Ikuti Baris Kode
          </GlassMenuCheckboxItem>
          <GlassMenuCheckboxItem
            value="callstack"
            checked={showCallStack}
            onCheckedChange={onShowCallStackChange}
          >
            Tampilkan Call Stack
          </GlassMenuCheckboxItem>
        </GlassMenuGroup>
      </GlassMenuContent>
    </GlassMenu>
  );
});

interface TracerFocusControlsProps {
  focusMode: FocusMode;
  onFocusModeChange: (mode: FocusMode) => void;
}

const TracerFocusControls = memo(function TracerFocusControls({
  focusMode,
  onFocusModeChange,
}: TracerFocusControlsProps) {
  return (
    <GlassTabs<FocusMode>
      aria-label="Mode Tampilan Live Tracer"
      size="md"
      value={focusMode}
      onValueChange={onFocusModeChange}
      options={FOCUS_OPTIONS}
    />
  );
});

interface CppLiveCodePaneProps {
  containerRef: RefObject<HTMLDivElement | null>;
  tokenizedLines: ReactNode[];
  startLineNo: number;
  primaryLines: Set<number>;
  secondaryLines: Set<number>;
  tone: "coral" | "teal";
  matched: boolean;
}

const CppLiveCodePane = memo(function CppLiveCodePane({
  containerRef,
  tokenizedLines,
  startLineNo,
  primaryLines,
  secondaryLines,
  tone,
  matched,
}: CppLiveCodePaneProps) {
  const firstPrimary = primaryLines.size > 0 ? Math.min(...primaryLines) : -1;

  return (
    <div
      ref={containerRef}
      data-glass-skip=""
      className="selectable-code thin-scroll min-h-0 flex-1 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-code)] py-2 font-mono text-[12px] leading-5"
    >
      {tokenizedLines.map((tokens, idx) => {
        const lineNo = startLineNo + idx;
        const isPrimary = primaryLines.has(lineNo);
        const isSecondary = secondaryLines.has(lineNo);
        const rowClass = isPrimary
          ? matched
            ? "border-l-2 border-emerald-500 bg-emerald-500/14"
            : tone === "coral"
            ? "border-l-2 border-rose-500 bg-rose-500/12"
            : "border-l-2 border-teal-500 bg-teal-500/14"
          : isSecondary
          ? tone === "coral"
            ? "border-l-2 border-rose-400/40 bg-rose-500/5"
            : "border-l-2 border-teal-400/40 bg-teal-500/5"
          : "border-l-2 border-transparent";

        return (
          <div
            key={lineNo}
            data-active-line={
              isPrimary && lineNo === firstPrimary ? "true" : undefined
            }
            className={`flex items-baseline gap-3 px-3 py-0.5 transition-colors duration-150 ${rowClass}`}
          >
            <span className="w-6 shrink-0 text-right text-[11px] text-[var(--text-muted)] select-none">
              {lineNo}
            </span>
            <span className="whitespace-pre">{tokens}</span>
          </div>
        );
      })}
    </div>
  );
});

export function TracerView({
  searchResult,
  coreFiles,
  autoPlaySignal,
  isActive = true,
  darkMode,
  onQuickPresetSearch,
}: TracerViewProps) {
  const [focusMode, setFocusMode] = useState<FocusMode>("split");
  const [speed, setSpeed] = useState<SpeedPreset>("normal");
  const [autoScroll, setAutoScroll] = useState(true);
  // Mode Ultra-Minimal: Call Stack dapat diaktifkan kapan saja lewat Opsi.
  const [showCallStack, setShowCallStack] = useState(false);
  const [timelineIdx, setTimelineIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const linearFrames = searchResult?.linear_trace.frames ?? [];
  const binaryFrames = searchResult?.binary_trace.frames ?? [];
  const maxTimelineIdx = Math.max(
    0,
    Math.max(linearFrames.length, binaryFrames.length) - 1
  );

  useEffect(() => {
    setTimelineIdx(0);
    setIsPlaying(autoPlaySignal > 0);
  }, [searchResult, autoPlaySignal]);

  useEffect(() => {
    if (!isActive && isPlaying) {
      setIsPlaying(false);
    }
  }, [isActive, isPlaying]);

  const linCodeRef = useRef<HTMLDivElement | null>(null);
  const binCodeRef = useRef<HTMLDivElement | null>(null);
  const callStackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isPlaying || !isActive) return;
    if (timelineIdx >= maxTimelineIdx) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setTimelineIdx((cur) => {
        if (cur >= maxTimelineIdx) {
          setIsPlaying(false);
          return cur;
        }
        return cur + 1;
      });
    }, SPEED_MS[speed]);
    return () => window.clearInterval(timer);
  }, [isPlaying, isActive, timelineIdx, maxTimelineIdx, speed]);

  useEffect(() => {
    if (!autoScroll || !isActive) return;
    const scrollActive = (container: HTMLDivElement | null) => {
      if (!container) return;
      const targetEl = container.querySelector<HTMLElement>(
        '[data-active-line="true"]'
      );
      if (targetEl) {
        targetEl.scrollIntoView({ block: "center", inline: "nearest" });
      }
    };
    scrollActive(linCodeRef.current);
    scrollActive(binCodeRef.current);
    if (callStackRef.current) {
      callStackRef.current.scrollLeft = callStackRef.current.scrollWidth;
    }
  }, [timelineIdx, focusMode, searchResult, autoScroll, isActive]);

  const handleStepNext = useCallback(() => {
    setIsPlaying(false);
    setTimelineIdx((i) => Math.min(maxTimelineIdx, i + 1));
  }, [maxTimelineIdx]);

  const handleStepPrev = useCallback(() => {
    setIsPlaying(false);
    setTimelineIdx((i) => Math.max(0, i - 1));
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setTimelineIdx(0);
  }, []);

  const handleEnd = useCallback(() => {
    setIsPlaying(false);
    setTimelineIdx(maxTimelineIdx);
  }, [maxTimelineIdx]);

  const togglePlay = useCallback(() => {
    if (maxTimelineIdx === 0) return;
    if (!isPlaying && timelineIdx >= maxTimelineIdx) {
      setTimelineIdx(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, maxTimelineIdx, timelineIdx]);

  useShortcut("space", () => {
    if (isActive) togglePlay();
  }, { description: "Putar/Jeda Tracer" });
  useShortcut("ArrowRight", () => {
    if (isActive) handleStepNext();
  }, { description: "Langkah berikutnya" });
  useShortcut("ArrowLeft", () => {
    if (isActive) handleStepPrev();
  }, { description: "Langkah sebelumnya" });
  useShortcut("r", () => {
    if (isActive) handleReset();
  }, { description: "Ulang ke awal" });
  useShortcut("g", () => {
    if (isActive) handleEnd();
  }, { description: "Lompat ke akhir" });

  const linearFile = useMemo(
    () => coreFiles.find((f) => f.name === "LinearSearch.h"),
    [coreFiles]
  );
  const binaryFile = useMemo(
    () => coreFiles.find((f) => f.name === "BinarySearch.h"),
    [coreFiles]
  );

  const linearTokens = useMemo(
    () =>
      (linearFile?.content ?? "")
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => highlightCppLine(line)),
    [linearFile]
  );

  const binaryTokens = useMemo(
    () =>
      (binaryFile?.content ?? "")
        .replace(/\r\n/g, "\n")
        .split("\n")
        .slice(6, 40)
        .map((line) => highlightCppLine(line)),
    [binaryFile]
  );

  const linIdx = Math.min(timelineIdx, Math.max(0, linearFrames.length - 1));
  const binIdx = Math.min(timelineIdx, Math.max(0, binaryFrames.length - 1));
  const curLinear = linearFrames[linIdx];
  const curBinary = binaryFrames[binIdx];

  const linDone =
    linearFrames.length > 0 && timelineIdx >= linearFrames.length - 1;
  const binDone =
    binaryFrames.length > 0 && timelineIdx >= binaryFrames.length - 1;

  const linHighlight = getLinearActiveLines(
    Boolean(curLinear?.matched),
    Boolean(searchResult?.linear_trace.found),
    linDone
  );
  const binHighlight = getBinaryActiveLines(curBinary?.decision);

  const callStack = useMemo(
    () => binaryFrames.slice(0, binIdx + 1),
    [binaryFrames, binIdx]
  );

  const nTotal = Math.max(1, searchResult?.n ?? 1000);
  const target = searchResult?.target ?? "BWA";
  const bootstrapped = Boolean(
    searchResult?.bootstrapped || nTotal > DATASET_ROWS
  );

  const linProgressPct =
    linearFrames.length > 1
      ? ((linIdx + 1) / linearFrames.length) * 100
      : 100;
  const binProgressPct =
    binaryFrames.length > 1
      ? ((binIdx + 1) / binaryFrames.length) * 100
      : 100;

  const linStatus = linDone
    ? curLinear?.matched
      ? { label: "Cocok", className: "bg-emerald-600 text-white" }
      : { label: "Selesai", className: "bg-rose-600 text-white" }
    : timelineIdx === 0 && !isPlaying
      ? { label: "Siap", className: "bg-slate-600/85 text-white dark:bg-slate-500/85" }
      : { label: "Memindai", className: "bg-rose-500/90 text-white" };

  const binStatus = binDone
    ? curBinary?.decision === "MATCH"
      ? { label: "Cocok", className: "bg-emerald-600 text-white" }
      : { label: "Selesai", className: "bg-teal-600 text-white" }
    : timelineIdx === 0 && !isPlaying
      ? { label: "Siap", className: "bg-slate-600/85 text-white dark:bg-slate-500/85" }
      : { label: "Mencari", className: "bg-teal-600/90 text-white" };

  const linearPane = (
    <article className="panel-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
      <header className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: "var(--coral)" }}
          />
          <h2 className="truncate text-sm font-semibold">Linear Search</h2>
          <span className="shrink-0 rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
            LinearSearch.h
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-xs">
          <span
            className="font-mono font-semibold tabular-nums"
            style={{ color: "var(--coral)" }}
          >
            {formatNumber(curLinear?.step ?? 0)} /{" "}
            {formatNumber(searchResult?.linear_trace.total_steps ?? 0)}
          </span>
          <div className="flex h-[22px] w-[74px] shrink-0 items-center justify-end">
            <GlassBadge
              speed={0}
              className={`w-[74px]! text-[11px]! ${linStatus.className}`}
            >
              {linStatus.label}
            </GlassBadge>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3.5">
        <LinearSpectrumArena
          nTotal={nTotal}
          totalSteps={searchResult?.linear_trace.total_steps ?? linearFrames.length}
          target={target}
          frame={curLinear}
          done={linDone}
          found={Boolean(searchResult?.linear_trace.found)}
          timeNs={searchResult?.linear?.time_ns ?? 0}
          isActive={isActive}
          darkMode={darkMode}
        />

        {showCallStack && (
          <div
            data-glass-skip=""
            className="flex h-7 shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pindai:
            </span>
            <span className="shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
              0 → {formatNumber(nTotal - 1)}
            </span>
            <span className="shrink-0 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
              {curLinear?.matched
                ? `Ketemu di #${formatNumber(curLinear.index)}`
                : !searchResult?.linear_trace.found && linDone
                ? "Seluruh indeks selesai dipindai"
                : `Memeriksa #${formatNumber(curLinear?.index ?? 0)}`}
            </span>
          </div>
        )}

        <CppLiveCodePane
          containerRef={linCodeRef}
          tokenizedLines={linearTokens}
          startLineNo={1}
          primaryLines={linHighlight.primary}
          secondaryLines={linHighlight.secondary}
          tone="coral"
          matched={Boolean(curLinear?.matched)}
        />
      </div>
    </article>
  );

  const binaryPane = (
    <article className="panel-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
      <header className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: "var(--teal)" }}
          />
          <h2 className="truncate text-sm font-semibold">Binary Search</h2>
          <span className="shrink-0 rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
            BinarySearch.h
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-xs">
          <span
            className="font-mono font-semibold tabular-nums"
            style={{ color: "var(--teal)" }}
          >
            Tahap {curBinary?.step ?? 0} /{" "}
            {searchResult?.binary_trace.total_steps ?? 0}
          </span>
          <div className="flex h-[22px] w-[74px] shrink-0 items-center justify-end">
            <GlassBadge
              speed={0}
              className={`w-[74px]! text-[11px]! ${binStatus.className}`}
            >
              {binStatus.label}
            </GlassBadge>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden p-3.5">
        <BinarySpectrumArena
          nTotal={nTotal}
          target={target}
          frames={binaryFrames}
          activeIdx={binIdx}
          done={binDone}
          timeNs={searchResult?.binary?.time_ns ?? 0}
          isActive={isActive}
          darkMode={darkMode}
        />

        {showCallStack && (
          <div
            ref={callStackRef}
            data-glass-skip=""
            className="flex h-7 shrink-0 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <span className="mr-1 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Call Stack:
            </span>
            {callStack.map((frame, i) => {
              const isTop = i === callStack.length - 1;
              return (
                <span
                  key={`${frame.depth}-${frame.low}-${frame.high}`}
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                    isTop
                      ? "border-teal-500 bg-teal-500/15 font-semibold text-teal-700 dark:text-teal-300"
                      : "border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--text-muted)] opacity-75"
                  }`}
                >
                  d{frame.depth} [{formatNumber(frame.low)}..{formatNumber(frame.high)}]
                </span>
              );
            })}
          </div>
        )}

        <CppLiveCodePane
          containerRef={binCodeRef}
          tokenizedLines={binaryTokens}
          startLineNo={7}
          primaryLines={binHighlight.primary}
          secondaryLines={binHighlight.secondary}
          tone="teal"
          matched={curBinary?.decision === "MATCH"}
        />
      </div>
    </article>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-y-auto px-4 py-3.5 sm:px-6 lg:overflow-hidden">
      {/* Bar Transport Simulasi (tinggi seragam 40px size="md") */}
      <section className="panel-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5">
        <TargetOptionsMenu
          target={target}
          nTotal={nTotal}
          bootstrapped={bootstrapped}
          speed={speed}
          onSpeedChange={setSpeed}
          autoScroll={autoScroll}
          onAutoScrollChange={setAutoScroll}
          showCallStack={showCallStack}
          onShowCallStackChange={setShowCallStack}
          onQuickPresetSearch={onQuickPresetSearch}
        />

        {/* Transport + GlassTooltips + Scrubber RangeSlider */}
        <div className="flex flex-wrap items-center gap-3">
          <GlassButtonGroup
            size="md"
            material="clear"
            aria-label="Kontrol Pemutaran Simulasi"
          >
            <GlassTooltip label="Ulang ke awal" shortcut="r" side="bottom">
              <GlassButtonGroupItem
                aria-label="Ulang ke awal"
                onClick={handleReset}
                disabled={timelineIdx === 0}
              >
                <HugeiconsIcon icon={PreviousIcon} />
              </GlassButtonGroupItem>
            </GlassTooltip>
            <GlassTooltip label="Langkah sebelumnya" shortcut="ArrowLeft" side="bottom">
              <GlassButtonGroupItem
                aria-label="Langkah sebelumnya"
                onClick={handleStepPrev}
                disabled={timelineIdx === 0}
              >
                <HugeiconsIcon icon={ArrowLeft01Icon} />
              </GlassButtonGroupItem>
            </GlassTooltip>
            <GlassButtonGroupSeparator />
            <GlassTooltip
              label={isPlaying ? "Jeda" : "Putar"}
              shortcut="Space"
              side="bottom"
            >
              <GlassButtonGroupItem
                aria-label={isPlaying ? "Jeda simulasi" : "Putar simulasi"}
                onClick={togglePlay}
                disabled={maxTimelineIdx === 0}
              >
                <HugeiconsIcon icon={isPlaying ? PauseIcon : PlayIcon} />
              </GlassButtonGroupItem>
            </GlassTooltip>
            <GlassButtonGroupSeparator />
            <GlassTooltip label="Langkah berikutnya" shortcut="ArrowRight" side="bottom">
              <GlassButtonGroupItem
                aria-label="Langkah berikutnya"
                onClick={handleStepNext}
                disabled={timelineIdx >= maxTimelineIdx}
              >
                <HugeiconsIcon icon={ArrowRight01Icon} />
              </GlassButtonGroupItem>
            </GlassTooltip>
            <GlassTooltip label="Lompat ke akhir" shortcut="g" side="bottom">
              <GlassButtonGroupItem
                aria-label="Lompat ke akhir"
                onClick={handleEnd}
                disabled={timelineIdx >= maxTimelineIdx}
              >
                <HugeiconsIcon icon={NextIcon} />
              </GlassButtonGroupItem>
            </GlassTooltip>
          </GlassButtonGroup>

          <div className="flex items-center gap-2.5">
            <div className="w-32 sm:w-44">
              <RangeSlider
                size="sm"
                trackStyle="glass"
                tone={
                  focusMode === "linear"
                    ? "coral"
                    : binDone && searchResult?.binary_trace.found
                      ? "emerald"
                      : "teal"
                }
                label=""
                showValue={false}
                min={0}
                max={Math.max(1, maxTimelineIdx)}
                step={1}
                color="#0d9488"
                value={maxTimelineIdx === 0 ? 1 : timelineIdx}
                onChange={(val) => {
                  if (maxTimelineIdx === 0) return;
                  setIsPlaying(false);
                  setTimelineIdx(
                    Math.min(maxTimelineIdx, Math.max(0, Math.round(val)))
                  );
                }}
              />
            </div>
            <span className="min-w-[98px] font-mono text-xs text-[var(--text-secondary)] tabular-nums">
              Langkah {timelineIdx + 1} / {maxTimelineIdx + 1}
            </span>
          </div>
        </div>

        <TracerFocusControls
          focusMode={focusMode}
          onFocusModeChange={setFocusMode}
        />
      </section>

      {/* Dual-Track Progress Liquid Glass (@ui-sdk/react/progress + Timeline) */}
      <div data-glass-skip="">
        <Timeline
          aria-label="Perbandingan Kemajuan Simulasi"
          orientation="horizontal"
          className="panel-surface grid grid-cols-1 gap-3 rounded-xl px-4 py-2 sm:grid-cols-2"
        >
          <TimelineItem className="flex items-center gap-2.5 text-xs">
            <TimelineMarker className="size-2 shrink-0 rounded-full bg-[var(--coral)]" />
            <TimelineTitle className="w-14 shrink-0 font-medium">
              Linear
            </TimelineTitle>
            <div className="min-w-0 flex-1">
              <GlassProgress
                value={linProgressPct}
                max={100}
                tone={linDone ? "emerald" : "coral"}
                size="sm"
                aria-label="Kemajuan simulasi Linear Search"
              />
            </div>
            <span className="w-14 shrink-0 text-right font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              {linIdx + 1}/{Math.max(1, linearFrames.length)}
            </span>
          </TimelineItem>

          <TimelineItem className="flex items-center gap-2.5 text-xs">
            <TimelineMarker className="size-2 shrink-0 rounded-full bg-[var(--teal)]" />
            <TimelineTitle className="w-14 shrink-0 font-medium">
              Binary
            </TimelineTitle>
            <div className="min-w-0 flex-1">
              <GlassProgress
                value={binProgressPct}
                max={100}
                tone={binDone ? "emerald" : "teal"}
                size="sm"
                aria-label="Kemajuan simulasi Binary Search"
              />
            </div>
            <span className="w-14 shrink-0 text-right font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              {binIdx + 1}/{Math.max(1, binaryFrames.length)}
            </span>
          </TimelineItem>
        </Timeline>
      </div>

      {/* Panel Dual Split Resizable / Mode Fokus */}
      <section className="flex min-h-0 flex-1 flex-col">
        {focusMode === "split" ? (
          <GlassResizableSplit
            autoSaveId="tracer-split-v1"
            defaultLeft={50}
            minLeft={30}
            minRight={30}
            leftAriaLabel="Ubah lebar panel Linear Search dan Binary Search"
            left={linearPane}
            right={binaryPane}
          />
        ) : focusMode === "linear" ? (
          linearPane
        ) : (
          binaryPane
        )}
      </section>
    </div>
  );
}
