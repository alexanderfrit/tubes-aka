import { Button } from "@ui-sdk/react/button";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";

import { GlassLayer, GlassLens, type GlassOptics } from "@/components/liquid-glass";
import { stepSpring, type Spring } from "@/components/liquid-glass/engine";
import { formatDurationNs, formatNumber } from "@/lib/api";
import type { FrameBinary, FrameLinear } from "@/lib/types";

const BAR_COUNT = 84;
const BIN_BARS = 45;
const CANVAS_HEIGHT = 114;

const LINEAR_BEAM_SPRING = { omega: 21, zeta: 0.54 } as const;
const BINARY_CAM_SPRING = { omega: 11, zeta: 0.78 } as const;
const BINARY_SLOT_SPRING = { omega: 17, zeta: 0.58 } as const;

const MID_CAPSULE_OPTICS: GlassOptics = {
  outlineColor: "#000000",
  outlineAlpha: 0.1,
  outlineWidth: 0.8,
  inner: 0.72,
  reflection: 0.9,
  caustic: 0.7,
  rim: 1.05,
  mirror: 0.65,
  saturation: 2,
  shadow: 1.2,
  shadowSoftness: 2.6,
  shadowOffset: 1.3,
  shadowFlush: true,
};

// Deterministik menghasilkan spektrum acak untuk menunjukkan data Linear belum terurut.
const UNSORTED_BAR_HEIGHTS = Array.from({ length: BAR_COUNT }, (_, i) => {
  const s = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  const frac = s - Math.floor(s);
  return 0.22 + frac * 0.7;
});

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function formatRatioPct(numerator: number, denominator: number): string {
  if (numerator <= 0 || denominator <= 0) return "0%";
  const pct = (numerator / denominator) * 100;
  if (pct < 0.1) return "< 0,1%";
  if (pct >= 99.95) return "100%";
  return `${pct.toFixed(1).replace(".", ",")}%`;
}

function useIsDarkTheme(): boolean {
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined"
      ? document.documentElement.getAttribute("data-theme") === "dark"
      : false
  );

  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setDark(el.getAttribute("data-theme") === "dark");
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => mo.disconnect();
  }, []);

  return dark;
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/* ============================================================================
 * LINEAR OPTICAL FLUID GLASS STAGE
 * ========================================================================== */

interface LinearSpectrumArenaProps {
  nTotal: number;
  totalSteps?: number;
  target: string;
  frame: FrameLinear | undefined;
  done: boolean;
  found: boolean;
  timeNs: number;
  isActive?: boolean;
  darkMode?: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  r: number;
}

export const LinearSpectrumArena = memo(function LinearSpectrumArena({
  nTotal,
  totalSteps,
  target,
  frame,
  done,
  found,
  timeNs,
  isActive = true,
  darkMode,
}: LinearSpectrumArenaProps) {
  const observedDark = useIsDarkTheme();
  const dark = darkMode ?? observedDark;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const scannerElRef = useRef<HTMLDivElement | null>(null);
  const tapeRef = useRef<HTMLDivElement | null>(null);
  const [scannerLive, setScannerLive] = useState(true);
  const [flowPulse, setFlowPulse] = useState(0);
  const [departing, setDeparting] = useState<{
    item: { index: number; country: string };
    side: "left" | "right";
  } | null>(null);

  const curIndex = frame?.index ?? 0;
  const matched = Boolean(frame?.matched);
  const notFoundEnd = !found && done;

  const effSteps = Math.max(1, totalSteps ?? nTotal);
  const isZoomed = effSteps >= 2 && effSteps < nTotal * 0.25;
  const visualSpan = isZoomed
    ? Math.max(effSteps, Math.ceil(effSteps / 0.78))
    : Math.max(1, nTotal);

  const activeBarIdx = clamp(
    Math.floor(((curIndex + 0.5) / visualSpan) * BAR_COUNT),
    0,
    BAR_COUNT - 1
  );
  const targetFrac = (activeBarIdx + 0.5) / BAR_COUNT;

  const windowItems = frame?.window ?? [];
  const prevWindowRef = useRef(windowItems);

  useLayoutEffect(() => {
    const prevItems = prevWindowRef.current;
    prevWindowRef.current = windowItems;
    if (!isActive) return;
    const prevStart = prevItems[0]?.index ?? -1;
    const nextStart = windowItems[0]?.index ?? -1;
    if (
      prevItems.length === 5 &&
      windowItems.length === 5 &&
      prevStart !== nextStart
    ) {
      const dir = nextStart > prevStart ? 1 : -1;
      const ghostItem = dir > 0 ? prevItems[0] : prevItems[4];
      setDeparting({
        item: ghostItem,
        side: dir > 0 ? "left" : "right",
      });
      const el = tapeRef.current;
      const reduced =
        typeof matchMedia === "function" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (el && !reduced) {
        el.getAnimations().forEach((a) => a.cancel());
        el.animate(
          [
            { transform: `translate3d(${dir * 20}%, 0, 0)` },
            { transform: "translate3d(0%, 0, 0)" },
          ],
          { duration: 230, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
      }
      setFlowPulse((p) => p + 1);
      const clearTimer = window.setTimeout(() => {
        setDeparting(null);
      }, 240);
      return () => window.clearTimeout(clearTimer);
    }
  }, [curIndex, windowItems, isActive]);

  const simRef = useRef<{
    beam: Spring;
    hitPulse: number;
    sparks: Spark[];
    size: { w: number; h: number };
  }>({
    beam: { x: targetFrac, v: 0 },
    hitPulse: matched ? 1 : 0,
    sparks: [],
    size: { w: 480, h: CANVAS_HEIGHT },
  });

  const targetRef = useRef({
    targetFrac,
    matched,
    notFoundEnd,
    dark,
    index: curIndex,
  });

  const prevIdx = targetRef.current.index;
  targetRef.current = {
    targetFrac,
    matched,
    notFoundEnd,
    dark,
    index: curIndex,
  };

  const wakeRef = useRef<() => void>(() => undefined);
  const linDrawNowRef = useRef<() => void>(() => undefined);
  const linResizeRef = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    linDrawNowRef.current();
  }, [dark]);

  useEffect(() => {
    if (!isActive) return;
    const el = tapeRef.current;
    el?.getAnimations().forEach((a) => a.cancel());
    setDeparting(null);
    linResizeRef.current();
    scannerElRef.current?.dispatchEvent(new Event("glass-measure"));
    wakeRef.current();
    setScannerLive(true);
    const settleTimer = window.setTimeout(() => {
      setScannerLive(false);
    }, 600);
    return () => window.clearTimeout(settleTimer);
  }, [isActive]);

  useEffect(() => {
    const state = simRef.current;
    if (curIndex !== prevIdx && state.size.w > 0) {
      const sx = 14 + targetFrac * (state.size.w - 28);
      for (let k = 0; k < 5; k++) {
        state.sparks.push({
          x: sx,
          y: state.size.h - 20 - Math.random() * 56,
          vx: -24 - Math.random() * 44,
          vy: -18 + Math.random() * 26,
          life: 1,
          r: 1.3 + Math.random() * 1.4,
        });
      }
      if (state.sparks.length > 16) {
        state.sparks.splice(0, state.sparks.length - 16);
      }
    }
    if (matched) {
      state.hitPulse = 1;
    }
    wakeRef.current();
    setScannerLive(true);
    const settleTimer = window.setTimeout(() => {
      setScannerLive(false);
    }, 450);
    return () => window.clearTimeout(settleTimer);
  }, [curIndex, prevIdx, targetFrac, matched, dark, target, nTotal]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastMs = 0;
    let lastLensX = -999;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 10) return;
      const w = Math.max(200, Math.round(rect.width));
      const h = CANVAS_HEIGHT;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (
        canvas.width !== Math.round(w * dpr) ||
        canvas.height !== Math.round(h * dpr)
      ) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      simRef.current.size = { w, h };
      wake();
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      const dt = lastMs ? Math.min((now - lastMs) / 1000, 0.08) : 1 / 60;
      lastMs = now;

      const s = simRef.current;
      const t = targetRef.current;
      const { w, h } = s.size;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      let moving = false;
      if (stepSpring(s.beam, t.targetFrac, LINEAR_BEAM_SPRING, dt)) {
        moving = true;
      }

      if (s.hitPulse > 0.005) {
        s.hitPulse = Math.max(0, s.hitPulse - dt * 1.25);
        moving = true;
      } else {
        s.hitPulse = 0;
      }

      if (s.sparks.length > 0) {
        moving = true;
        for (let i = s.sparks.length - 1; i >= 0; i--) {
          const sp = s.sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt * 2.5;
          if (sp.life <= 0) s.sparks.splice(i, 1);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padX = 14;
      const innerW = w - padX * 2;
      const baselineY = h - 10;
      const maxBarH = 74;
      const beamFrac = clamp(s.beam.x, 0, 1);
      const activePx = padX + beamFrac * innerW;
      const scannerEl = scannerElRef.current;
      if (scannerEl) {
        const lensX = clamp(activePx - 14, padX - 4, w - padX - 24);
        scannerEl.style.transform = `translate3d(${lensX.toFixed(2)}px, 0, 0)`;
        if (Math.abs(lensX - lastLensX) >= 0.25) {
          lastLensX = lensX;
          scannerEl.dispatchEvent(new Event("glass-measure"));
        }
      }

      const coral = t.dark ? "#fb7185" : "#e1485b";
      const emerald = t.dark ? "#34d399" : "#059669";
      const accent = t.matched ? emerald : coral;
      const [ar, ag, ab] = t.matched
        ? t.dark
          ? [52, 211, 153]
          : [16, 185, 129]
        : t.dark
          ? [251, 113, 133]
          : [244, 63, 94];
      const rgba = (a: number) => `rgba(${ar}, ${ag}, ${ab}, ${a})`;

      // Layer 1: Pendaran volumetrik elips murni yang sangat halus tanpa garis gelombang
      const glowRx = Math.max(46, Math.min(activePx - padX + 26, innerW * 0.44));
      const glowRy = 52;
      const glowCx = Math.max(padX + glowRx * 0.35, activePx - glowRx * 0.32);
      const glowCy = baselineY - 14;
      ctx.save();
      ctx.translate(glowCx, glowCy);
      ctx.scale(glowRx, glowRy);
      const volGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      volGrad.addColorStop(0, rgba(t.dark ? 0.14 : 0.11));
      volGrad.addColorStop(0.55, rgba(t.dark ? 0.05 : 0.04));
      volGrad.addColorStop(1, rgba(0));
      ctx.fillStyle = volGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Aura radial simetris di balik lensa pemindai WebGL2
      const auraGrad = ctx.createRadialGradient(
        activePx,
        baselineY - 36,
        2,
        activePx,
        baselineY - 36,
        36
      );
      auraGrad.addColorStop(0, rgba(t.dark ? 0.14 : 0.12));
      auraGrad.addColorStop(1, rgba(0));
      ctx.fillStyle = auraGrad;
      ctx.fillRect(activePx - 38, 6, 76, baselineY - 4);

      // Lantai cermin kaca tipis di bawah kapsul
      ctx.strokeStyle = t.dark
        ? "rgba(255, 255, 255, 0.08)"
        : "rgba(15, 23, 42, 0.07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, baselineY + 2);
      ctx.lineTo(w - padX, baselineY + 2);
      ctx.stroke();

      const stepW = innerW / BAR_COUNT;
      const baseBarW = Math.max(2.2, stepW * 0.56);
      const activeBarPos = beamFrac * BAR_COUNT;

      // Kapsul-kapsul kaca kristal berkilau dengan gelombang angkat kenyal di sekitar kursor
      for (let i = 0; i < BAR_COUNT; i++) {
        const dist = Math.abs(i + 0.5 - activeBarPos);
        const wave = Math.exp(-(dist * dist) / 9.5);
        const lift = wave * 5.5;
        const bw = baseBarW + wave * 1.1;
        const bx = padX + i * stepW + (stepW - bw) / 2;
        const bh = UNSORTED_BAR_HEIGHTS[i] * maxBarH + lift;
        const by = baselineY - bh;
        const visited = i + 0.5 <= activeBarPos;
        const isHot = dist < 0.75;

        const barGrad = ctx.createLinearGradient(bx, by, bx, baselineY);
        if (isHot) {
          barGrad.addColorStop(0, t.dark ? "#ffffff" : "#fff1f2");
          barGrad.addColorStop(0.28, accent);
          barGrad.addColorStop(
            1,
            t.matched ? "rgba(5,150,105,0.65)" : "rgba(225,72,91,0.65)"
          );
        } else if (visited) {
          const prox = clamp(0.28 + 0.62 * (i / Math.max(1, activeBarPos)), 0.25, 0.9);
          barGrad.addColorStop(
            0,
            t.dark
              ? `rgba(253, 164, 175, ${Math.min(0.95, prox + 0.12).toFixed(2)})`
              : `rgba(244, 63, 94, ${Math.min(0.88, prox).toFixed(2)})`
          );
          barGrad.addColorStop(
            1,
            t.dark
              ? `rgba(225, 29, 72, ${(prox * 0.45).toFixed(2)})`
              : `rgba(225, 72, 91, ${(prox * 0.35).toFixed(2)})`
          );
        } else {
          barGrad.addColorStop(
            0,
            t.dark ? "rgba(255, 255, 255, 0.28)" : "rgba(148, 163, 184, 0.42)"
          );
          barGrad.addColorStop(
            1,
            t.dark ? "rgba(148, 163, 184, 0.08)" : "rgba(148, 163, 184, 0.14)"
          );
        }

        roundedRectPath(ctx, bx, by, bw, bh, bw / 2);
        ctx.fillStyle = barGrad;
        ctx.fill();

        // Pantulan meniskus atas kaca pada setiap kapsul
        if (bh > 8) {
          ctx.fillStyle = isHot
            ? "rgba(255,255,255,0.88)"
            : t.dark
              ? "rgba(255,255,255,0.34)"
              : "rgba(255,255,255,0.72)";
          roundedRectPath(ctx, bx + 0.4, by + 0.6, Math.max(1, bw - 0.8), 2.2, 1.1);
          ctx.fill();
        }
      }

      // Riak kristal melebar ketika target ditemukan (lensa pemindai dirender oleh <GlassLayer live /> WebGL2 di atas kanvas)
      if (s.hitPulse > 0) {
        for (let ring = 0; ring < 2; ring++) {
          const p = clamp(1 - s.hitPulse + ring * 0.22, 0, 1);
          const ringR = p * 44 + 6;
          const alpha = (1 - p) * (t.dark ? 0.78 : 0.68);
          ctx.save();
          ctx.strokeStyle = `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2 - ring * 0.6;
          ctx.beginPath();
          ctx.arc(activePx, baselineY - 34, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Percikan cahaya cair
      for (const sp of s.sparks) {
        const sparkGrad = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, sp.r * 2);
        sparkGrad.addColorStop(
          0,
          t.dark
            ? `rgba(255, 241, 242, ${sp.life.toFixed(2)})`
            : `rgba(225, 72, 91, ${sp.life.toFixed(2)})`
        );
        sparkGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sparkGrad;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (moving) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        lastMs = 0;
      }
    };

    const wake = () => {
      if (!rafId) rafId = requestAnimationFrame(drawFrame);
    };
    wakeRef.current = wake;
    linResizeRef.current = resize;
    linDrawNowRef.current = () => {
      if (simRef.current.size.w > 0) drawFrame(performance.now());
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const scannedPct = formatRatioPct(curIndex + 1, nTotal);
  const statusPill = matched
    ? `Cocok · "${frame?.country ?? target}"`
    : notFoundEnd
      ? `Tidak ditemukan`
      : `"${frame?.country ?? "-"}" ≠ "${target}"`;

  const windowKey = `${windowItems.map((it) => `${it.index}:${it.country}`).join("|")}|${matched}|${dark}|${isActive}`;
  const scannerOptics: GlassOptics = {
    bendMode: "bezel",
    bendDepth: 0.65,
    refraction: 2.85,
    dispersion: 0.95,
    zoom: 1.24,
    rimShine: 0.95,
    rim: 1.35,
    reflection: 1.0,
    caustic: 0.85,
    mirror: 0.9,
    saturation: 2.1,
    shadow: 0.9,
    shadowSoftness: 1.9,
    shadowOffset: 0.65,
    borderColor: matched ? "#10b981" : dark ? "#fda4af" : "#e1485b",
    borderAlpha: matched ? 0.68 : dark ? 0.48 : 0.56,
    borderWidth: 1.15,
  };

  return (
    <div className="relative flex shrink-0 flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white/55 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md dark:border-white/[0.12] dark:bg-white/[0.04] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]">
      {/* Kilau spekular rim atas */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-8 top-0 z-10 h-px bg-gradient-to-r from-transparent ${
          matched ? "via-emerald-400/65" : "via-rose-400/60"
        } to-transparent`}
      />

      {/* Bar Status Ringkas */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white/35 px-3 dark:border-white/[0.08] dark:bg-white/[0.02]">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold leading-none shadow-2xs backdrop-blur-sm ${
              matched
                ? "border-emerald-500/45 bg-emerald-500/16 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300"
            }`}
          >
            {statusPill}
          </span>
          <span className="min-w-0 truncate font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            Indeks #{formatNumber(curIndex)}
          </span>
        </div>
        <span className="shrink-0 rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums dark:bg-white/[0.06]">
          {scannedPct} dipindai
        </span>
      </div>

      {/* Kanvas Spektrum Kaca Cair + Overlay Lensa WebGL2 Asli */}
      <div
        ref={hostRef}
        data-linear-stage=""
        className="relative h-[114px] w-full shrink-0 overflow-hidden bg-gradient-to-b from-white/25 to-transparent dark:from-white/[0.02] dark:to-transparent"
      >
        <canvas ref={canvasRef} className="block size-full" />
        <div
          ref={scannerElRef}
          aria-hidden
          data-glass-host=""
          className={`pointer-events-none absolute top-[6px] left-0 z-10 h-[98px] w-[28px] rounded-full border backdrop-blur-[1px] will-change-transform ${
            matched
              ? "border-emerald-500/55 bg-emerald-400/14"
              : "border-rose-500/45 bg-white/20 dark:border-rose-300/40 dark:bg-white/10"
          }`}
        >
          <GlassLayer
            material="clear"
            backdrop="[data-linear-stage]"
            live={scannerLive}
            tint={dark ? 0.08 : 0.1}
            blur={0}
            swell={false}
            optics={scannerOptics}
          />
        </div>
      </div>

      {/* Pita 5 Baris Sekitar — Rel Kaca Buram + Conveyor Tape Berjalan di Bawah Lensa WebGL2 Persistent */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-t border-black/[0.06] bg-black/[0.02] px-2.5 py-1 dark:border-white/[0.08] dark:bg-white/[0.025]">
        <div
          role="tablist"
          aria-label="Jendela indeks Linear Search"
          data-glass-host=""
          className="relative isolate grid min-w-0 flex-1 grid-cols-5 gap-1 rounded-full border border-black/[0.08] bg-white/45 p-0.5 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06),0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-md dark:border-white/[0.11] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.08)]"
        >
          <GlassLens
            value={windowItems.length ? String(curIndex) : null}
            bounce
            persistent
            repaintKey={windowKey}
            flowPulse={flowPulse}
          />

          {/* 5 slot stasioner sebagai jangkar koordinat GlassLens */}
          {windowItems.map((item) => {
            const isCursor = item.index === curIndex;
            const isMatchCell = isCursor && matched;
            return (
              <div
                key={`slot-${item.index}`}
                role="tab"
                tabIndex={-1}
                aria-selected={isCursor}
                aria-label={`#${item.index} ${item.country}`}
                className={`pointer-events-none relative h-7 rounded-full select-none transition-colors duration-200 [[data-glass-moving]_&]:transition-none ${
                  isMatchCell
                    ? "font-bold text-emerald-800 dark:text-emerald-200"
                    : isCursor
                      ? "font-bold text-rose-800 dark:text-rose-200"
                      : "text-[var(--text-muted)]"
                }`}
              >
                {isCursor && (
                  <span
                    aria-hidden
                    data-glass-highlight=""
                    className={`absolute inset-0 rounded-full shadow-xs [[data-glass-moving]_&]:opacity-0 ${
                      isMatchCell
                        ? "bg-emerald-100/90 ring-1 ring-inset ring-emerald-500/40 dark:bg-emerald-900/75"
                        : "bg-rose-50/95 ring-1 ring-inset ring-rose-500/35 dark:bg-rose-950/75"
                    }`}
                  />
                )}
              </div>
            );
          })}

          {/* Lapisan conveyor tape beranimasi fisik meluncur di bawah lensa kaca cair */}
          <div className="pointer-events-none absolute inset-0.5 z-20 overflow-hidden rounded-full">
            <div
              ref={tapeRef}
              className="relative grid h-full w-full grid-cols-5 gap-1 will-change-transform"
            >
              {departing && (
                <div
                  aria-hidden
                  style={{
                    left: departing.side === "left" ? "-20%" : "100%",
                    width: "20%",
                  }}
                  className="pointer-events-none absolute top-0 bottom-0 flex items-center justify-center px-2 font-mono text-[10.5px] text-[var(--text-muted)] select-none"
                >
                  <span className="min-w-0 truncate">
                    #{departing.item.index} {departing.item.country}
                  </span>
                </div>
              )}
              {windowItems.map((item) => {
                const isCursor = item.index === curIndex;
                const isMatchCell = isCursor && matched;
                return (
                  <div
                    key={item.index}
                    className={`flex items-center justify-center gap-1 px-2 font-mono text-[10.5px] select-none ${
                      isMatchCell
                        ? "font-bold text-emerald-800 dark:text-emerald-200"
                        : isCursor
                          ? "font-bold text-rose-800 dark:text-rose-200"
                          : "text-[var(--text-muted)]"
                    }`}
                  >
                    {isCursor && (
                      <span
                        className="size-1.5 shrink-0 rounded-full shadow-xs"
                        style={{
                          backgroundColor: isMatchCell
                            ? "var(--emerald)"
                            : "var(--coral)",
                        }}
                      />
                    )}
                    <span className="min-w-0 truncate">
                      #{item.index} {item.country}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-black/[0.07] bg-white/70 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--text-secondary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] tabular-nums dark:border-white/[0.1] dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          {formatDurationNs(timeNs)}
        </span>
      </div>
    </div>
  );
});

/* ============================================================================
 * BINARY FLOATING PRISM & OPTICAL REFRACTION STAGE
 * ========================================================================== */

function computeSteppedCamera(
  frames: FrameBinary[],
  activeIdx: number,
  safeN: number
): { start: number; end: number } {
  const minCamSpan = Math.min(safeN, 15);
  let camStart = 0;
  let camEnd = safeN;

  const limit = Math.min(activeIdx, frames.length - 1);
  for (let k = 0; k <= limit; k++) {
    const f = frames[k];
    if (!f || f.decision === "NOT_FOUND" || f.low > f.high) continue;
    const low = clamp(f.low, 0, safeN - 1);
    const high = clamp(f.high, low, safeN - 1);
    const span = high - low + 1;
    const camSpan = Math.max(1, camEnd - camStart);

    const outOfView = low < camStart || high + 1 > camEnd;
    const tooSmall = span < camSpan * 0.22 && camSpan > minCamSpan + 0.5;

    if (outOfView || tooSmall) {
      const nextSpan = clamp(
        Math.max(span / 0.65, minCamSpan),
        minCamSpan,
        safeN
      );
      const center = (low + high + 1) / 2;
      camStart = clamp(center - nextSpan / 2, 0, Math.max(0, safeN - nextSpan));
      camEnd = camStart + nextSpan;
    }
  }
  return { start: camStart, end: camEnd };
}

interface BinarySpectrumArenaProps {
  nTotal: number;
  target: string;
  frames: FrameBinary[];
  activeIdx: number;
  done: boolean;
  timeNs: number;
  isActive?: boolean;
  darkMode?: boolean;
}

export const BinarySpectrumArena = memo(function BinarySpectrumArena({
  nTotal,
  target,
  frames,
  activeIdx,
  done,
  timeNs,
  isActive = true,
  darkMode,
}: BinarySpectrumArenaProps) {
  const observedDark = useIsDarkTheme();
  const dark = darkMode ?? observedDark;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const binLensElRef = useRef<HTMLDivElement | null>(null);
  const [binLensLive, setBinLensLive] = useState(true);
  const [overviewZoomOut, setOverviewZoomOut] = useState(false);

  useEffect(() => {
    setOverviewZoomOut(false);
  }, [done, activeIdx, target, nTotal]);

  const curFrame = frames[activeIdx];
  const isNotFound = curFrame?.decision === "NOT_FOUND";
  const isMatch = curFrame?.decision === "MATCH";
  const safeN = Math.max(1, nTotal);

  const rawLow = curFrame?.low ?? 0;
  const rawHigh = curFrame?.high ?? safeN - 1;
  const validRange = !isNotFound && rawLow <= rawHigh;

  const lastValidMid =
    curFrame && curFrame.mid >= 0
      ? curFrame.mid
      : [...frames.slice(0, activeIdx + 1)]
          .reverse()
          .find((f) => f.mid >= 0)?.mid ?? Math.floor(safeN / 2);

  // Jendela kamera bertahap: diam selama rentang masih >= 22% layar agar lompatan kursor tampak jelas,
  // lalu melakukan zoom bertahap (1x -> ~5x -> ~21x -> 67x) secara deterministik.
  const steppedCam = computeSteppedCamera(frames, activeIdx, safeN);
  const steppedZoomFactor = safeN / Math.max(1, steppedCam.end - steppedCam.start);
  const isOverview = done && overviewZoomOut;
  const targetCamStart = isOverview ? 0 : steppedCam.start;
  const targetCamEnd = isOverview ? safeN : steppedCam.end;
  const targetCamSpan = Math.max(1, targetCamEnd - targetCamStart);

  const zoomFactor = safeN / targetCamSpan;
  const zoomLabel =
    zoomFactor >= 1.2
      ? zoomFactor >= 10
        ? `${formatNumber(Math.round(zoomFactor))}×`
        : `${zoomFactor.toFixed(1).replace(".", ",")}×`
      : null;

  const targetLowSlot = clamp(
    Math.floor(((rawLow - targetCamStart) / targetCamSpan) * BIN_BARS),
    0,
    BIN_BARS - 1
  );
  const targetHighSlot = clamp(
    Math.floor(((rawHigh + 0.999 - targetCamStart) / targetCamSpan) * BIN_BARS),
    targetLowSlot,
    BIN_BARS - 1
  );
  const targetMidSlot = validRange
    ? clamp(
        Math.floor(((lastValidMid + 0.5 - targetCamStart) / targetCamSpan) * BIN_BARS),
        targetLowSlot,
        targetHighSlot
      )
    : clamp(
        Math.floor(((lastValidMid + 0.5 - targetCamStart) / targetCamSpan) * BIN_BARS),
        0,
        BIN_BARS - 1
      );

  const visitedMids = frames
    .slice(0, activeIdx + 1)
    .filter((f) => f.mid >= 0)
    .map((f) => f.mid);

  const showResetZoomBtn =
    done && (steppedZoomFactor >= 1.2 || visitedMids.length >= 2);

  const simRef = useRef<{
    camStart: Spring;
    camEnd: Spring;
    lowSlot: Spring;
    highSlot: Spring;
    midSlot: Spring;
    lastN: number;
    arcPulse: number;
    hitPulse: number;
    size: { w: number; h: number };
  }>({
    camStart: { x: targetCamStart, v: 0 },
    camEnd: { x: targetCamEnd, v: 0 },
    lowSlot: { x: targetLowSlot, v: 0 },
    highSlot: { x: targetHighSlot + 1, v: 0 },
    midSlot: { x: targetMidSlot + 0.5, v: 0 },
    lastN: safeN,
    arcPulse: 0,
    hitPulse: isMatch ? 1 : 0,
    size: { w: 480, h: CANVAS_HEIGHT },
  });

  const targetRef = useRef({
    targetCamStart,
    targetCamEnd,
    targetLowSlot,
    targetHighSlot,
    targetMidSlot,
    visitedMids,
    showAllGuides: isOverview,
    curFrame,
    isNotFound,
    isMatch,
    dark,
    target,
    safeN,
    activeIdx,
  });

  const prevStep = targetRef.current.activeIdx;
  targetRef.current = {
    targetCamStart,
    targetCamEnd,
    targetLowSlot,
    targetHighSlot,
    targetMidSlot,
    visitedMids,
    showAllGuides: isOverview,
    curFrame,
    isNotFound,
    isMatch,
    dark,
    target,
    safeN,
    activeIdx,
  };

  const wakeRef = useRef<() => void>(() => undefined);
  const binDrawNowRef = useRef<() => void>(() => undefined);
  const binResizeRef = useRef<() => void>(() => undefined);

  useLayoutEffect(() => {
    binDrawNowRef.current();
  }, [dark]);

  useEffect(() => {
    if (!isActive) return;
    binResizeRef.current();
    binLensElRef.current?.dispatchEvent(new Event("glass-measure"));
    wakeRef.current();
    setBinLensLive(true);
    const settleTimer = window.setTimeout(() => {
      setBinLensLive(false);
    }, 750);
    return () => window.clearTimeout(settleTimer);
  }, [isActive]);

  useEffect(() => {
    const s = simRef.current;
    if (s.lastN !== safeN) {
      s.lastN = safeN;
      s.camStart = { x: targetCamStart, v: 0 };
      s.camEnd = { x: targetCamEnd, v: 0 };
      s.lowSlot = { x: targetLowSlot, v: 0 };
      s.highSlot = { x: targetHighSlot + 1, v: 0 };
      s.midSlot = { x: targetMidSlot + 0.5, v: 0 };
    }
    if (activeIdx !== prevStep && visitedMids.length > 1) {
      s.arcPulse = 0.01;
    }
    if (isMatch) {
      s.hitPulse = 1;
    }
    wakeRef.current();
    setBinLensLive(true);
    const settleTimer = window.setTimeout(() => {
      setBinLensLive(false);
    }, 750);
    return () => window.clearTimeout(settleTimer);
  }, [
    activeIdx,
    prevStep,
    targetCamStart,
    targetCamEnd,
    targetLowSlot,
    targetHighSlot,
    targetMidSlot,
    isMatch,
    isNotFound,
    isOverview,
    dark,
    safeN,
    visitedMids.length,
  ]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastMs = 0;
    let lastBinLensX = -999;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width < 10) return;
      const w = Math.max(200, Math.round(rect.width));
      const h = CANVAS_HEIGHT;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (
        canvas.width !== Math.round(w * dpr) ||
        canvas.height !== Math.round(h * dpr)
      ) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      simRef.current.size = { w, h };
      wake();
    };

    const drawFrame = (now: number) => {
      rafId = 0;
      const dt = lastMs ? Math.min((now - lastMs) / 1000, 0.08) : 1 / 60;
      lastMs = now;

      const s = simRef.current;
      const t = targetRef.current;
      const { w, h } = s.size;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      let moving = false;
      if (stepSpring(s.camStart, t.targetCamStart, BINARY_CAM_SPRING, dt)) {
        moving = true;
      }
      if (stepSpring(s.camEnd, t.targetCamEnd, BINARY_CAM_SPRING, dt)) {
        moving = true;
      }
      if (stepSpring(s.lowSlot, t.targetLowSlot, BINARY_SLOT_SPRING, dt)) {
        moving = true;
      }
      if (stepSpring(s.highSlot, t.targetHighSlot + 1, BINARY_SLOT_SPRING, dt)) {
        moving = true;
      }
      if (stepSpring(s.midSlot, t.targetMidSlot + 0.5, BINARY_SLOT_SPRING, dt)) {
        moving = true;
      }

      if (s.arcPulse > 0 && s.arcPulse < 1) {
        s.arcPulse = Math.min(1, s.arcPulse + dt * 2.4);
        if (s.arcPulse < 1) moving = true;
        else s.arcPulse = 0;
      }

      if (s.hitPulse > 0.005) {
        s.hitPulse = Math.max(0, s.hitPulse - dt * 1.25);
        moving = true;
      } else {
        s.hitPulse = 0;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padX = 14;
      const innerW = w - padX * 2;
      const baselineY = h - 10;
      const maxBarH = 74;

      const camStart = s.camStart.x;
      const camSpan = Math.max(1, s.camEnd.x - s.camStart.x);
      const lowSlotClamped = clamp(s.lowSlot.x, 0, BIN_BARS - 1);
      const highSlotClamped = clamp(s.highSlot.x, lowSlotClamped + 1, BIN_BARS);
      const midSlotClamped = clamp(s.midSlot.x, 0.5, BIN_BARS - 0.5);

      const lowPx = padX + (lowSlotClamped / BIN_BARS) * innerW;
      const highPx = padX + (highSlotClamped / BIN_BARS) * innerW;
      const midPx = padX + (midSlotClamped / BIN_BARS) * innerW;

      const lensEl = binLensElRef.current;
      if (lensEl) {
        const lensX = clamp(midPx - 13, padX - 4, w - padX - 22);
        lensEl.style.transform = `translate3d(${lensX.toFixed(2)}px, 0, 0)`;
        lensEl.style.opacity = t.isNotFound ? "0" : "1";
        if (Math.abs(lensX - lastBinLensX) >= 0.25) {
          lastBinLensX = lensX;
          lensEl.dispatchEvent(new Event("glass-measure"));
        }
      }

      const teal = t.dark ? "#2dd4bf" : "#0d9488";
      const cyan = t.dark ? "#38bdf8" : "#0284c7";
      const amber = t.dark ? "#fbbf24" : "#d97706";
      const emerald = t.dark ? "#34d399" : "#059669";

      // Aura radial halus di balik lensa WebGL2 aktif
      if (!t.isNotFound) {
        const [ar, ag, ab] = t.isMatch
          ? t.dark
            ? [52, 211, 153]
            : [16, 185, 129]
          : t.dark
            ? [251, 191, 36]
            : [217, 119, 6];
        const auraGrad = ctx.createRadialGradient(
          midPx,
          baselineY - 36,
          2,
          midPx,
          baselineY - 36,
          34
        );
        auraGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${t.dark ? 0.14 : 0.12})`);
        auraGrad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
        ctx.fillStyle = auraGrad;
        ctx.fillRect(midPx - 36, 6, 72, baselineY - 4);
      }

      // Prisma kapsul kaca aktif saat rentang masih lebar; memudar halus ketika sempit (<76px -> 44px) atau Cocok agar bebas glass-on-glass
      const prismW = highPx - lowPx;
      const prismFade = t.isMatch ? 0 : clamp((prismW - 44) / 32, 0, 1);
      if (!t.isNotFound && prismW > 4 && prismFade > 0.02) {
        ctx.save();
        ctx.globalAlpha = prismFade;
        const prismGrad = ctx.createLinearGradient(
          lowPx,
          8,
          lowPx,
          baselineY
        );
        prismGrad.addColorStop(
          0,
          t.dark ? "rgba(56, 189, 248, 0.16)" : "rgba(14, 165, 233, 0.14)"
        );
        prismGrad.addColorStop(1, "rgba(45, 212, 191, 0.04)");
        roundedRectPath(ctx, lowPx, 8, prismW, baselineY - 8, 10);
        ctx.fillStyle = prismGrad;
        ctx.fill();

        const rimGrad = ctx.createLinearGradient(lowPx, 8, highPx, baselineY);
        rimGrad.addColorStop(0, "rgba(255, 255, 255, 0.7)");
        rimGrad.addColorStop(0.5, cyan);
        rimGrad.addColorStop(1, teal);
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Kilau spekular atas di dalam prisma kaca
        if (prismW > 24) {
          ctx.fillStyle = t.dark
            ? "rgba(255, 255, 255, 0.22)"
            : "rgba(255, 255, 255, 0.65)";
          roundedRectPath(ctx, lowPx + 6, 10, prismW - 12, 2.5, 1.2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Lantai cermin tipis
      ctx.strokeStyle = t.dark
        ? "rgba(255, 255, 255, 0.08)"
        : "rgba(15, 23, 42, 0.07)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, baselineY + 2);
      ctx.lineTo(w - padX, baselineY + 2);
      ctx.stroke();

      const stepW = innerW / BIN_BARS;
      const baseBarW = Math.max(4, stepW * 0.58);

      // Kapsul data terurut dalam jendela kamera aktif
      for (let i = 0; i < BIN_BARS; i++) {
        const dataFrac = clamp(
          (camStart + ((i + 0.5) / BIN_BARS) * camSpan) / t.safeN,
          0,
          1
        );
        const quantized = Math.floor(dataFrac * 18) / 18;
        const normH = 0.18 + (dataFrac * 0.72 + quantized * 0.28) * 0.72;
        const distMid = Math.abs(i + 0.5 - midSlotClamped);
        const swellMid = !t.isNotFound ? Math.exp(-(distMid * distMid) / 3.2) : 0;
        const bw = baseBarW + swellMid * 1.1;
        const bx = padX + i * stepW + (stepW - bw) / 2;
        const bh = normH * maxBarH + swellMid * 5;
        const by = baselineY - bh;
        const inside =
          !t.isNotFound &&
          i + 0.5 >= lowSlotClamped &&
          i + 0.5 <= highSlotClamped;
        const isMid = !t.isNotFound && distMid < 0.55;

        const barGrad = ctx.createLinearGradient(bx, by, bx, baselineY);
        if (isMid) {
          barGrad.addColorStop(0, "#ffffff");
          barGrad.addColorStop(0.28, t.isMatch ? emerald : amber);
          barGrad.addColorStop(1, t.isMatch ? teal : amber);
        } else if (inside) {
          barGrad.addColorStop(0, t.isMatch ? emerald : cyan);
          barGrad.addColorStop(1, teal);
        } else {
          barGrad.addColorStop(
            0,
            t.dark ? "rgba(100, 116, 139, 0.16)" : "rgba(148, 163, 184, 0.28)"
          );
          barGrad.addColorStop(
            1,
            t.dark ? "rgba(100, 116, 139, 0.05)" : "rgba(148, 163, 184, 0.1)"
          );
        }

        roundedRectPath(ctx, bx, by, bw, bh, bw / 2);
        ctx.fillStyle = barGrad;
        ctx.fill();

        if (bh > 8 && (inside || isMid)) {
          ctx.fillStyle = isMid
            ? "rgba(255,255,255,0.92)"
            : t.dark
              ? "rgba(255,255,255,0.4)"
              : "rgba(255,255,255,0.75)";
          roundedRectPath(ctx, bx + 0.4, by + 0.6, Math.max(1, bw - 0.8), 2.2, 1.1);
          ctx.fill();
        }
      }

      // Tirai kaca buram (frosted elimination veil) pada bagian yang gugur
      const drawFrostedVeil = (x0: number, cw: number) => {
        if (cw <= 2) return;
        ctx.save();
        const veilGrad = ctx.createLinearGradient(x0, 8, x0, baselineY);
        veilGrad.addColorStop(
          0,
          t.dark ? "rgba(8, 10, 15, 0.56)" : "rgba(241, 245, 249, 0.58)"
        );
        veilGrad.addColorStop(
          1,
          t.dark ? "rgba(8, 10, 15, 0.34)" : "rgba(241, 245, 249, 0.38)"
        );
        roundedRectPath(ctx, x0, 8, cw, baselineY - 8, 8);
        ctx.fillStyle = veilGrad;
        ctx.fill();
        ctx.strokeStyle = t.dark
          ? "rgba(255, 255, 255, 0.06)"
          : "rgba(15, 23, 42, 0.06)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      };

      drawFrostedVeil(padX, Math.max(0, lowPx - padX - 2));
      drawFrostedVeil(highPx + 2, Math.max(0, padX + innerW - highPx - 2));

      // Busur lompatan Binary: 1 busur terbaru saat fokus zoom, atau semua busur setelah Reset Zoom (1x)
      const mids = t.visitedMids;
      if (t.showAllGuides && mids.length >= 2) {
        const projectGuidePx = (idx: number, isFinal: boolean) =>
          isFinal && !t.isNotFound
            ? midPx
            : padX + clamp((idx + 0.5 - camStart) / camSpan, 0, 1) * innerW;

        for (let i = 1; i < mids.length; i++) {
          const isFinal = i === mids.length - 1;
          const prevMx = projectGuidePx(mids[i - 1], false);
          const mx = projectGuidePx(mids[i], isFinal);
          const dist = Math.abs(mx - prevMx);
          if (dist <= 4 && !isFinal) continue;

          const ctrlX = (prevMx + mx) / 2;
          const arcY = clamp(48 - Math.min(34, dist * 0.24), 10, 48);

          ctx.save();
          if (isFinal) {
            const arcGrad = ctx.createLinearGradient(prevMx, 0, mx, 0);
            arcGrad.addColorStop(
              0,
              t.dark ? "rgba(45, 212, 191, 0.35)" : "rgba(13, 148, 136, 0.32)"
            );
            arcGrad.addColorStop(
              1,
              t.isMatch
                ? t.dark
                  ? "rgba(52, 211, 153, 0.9)"
                  : "rgba(5, 150, 105, 0.85)"
                : t.dark
                  ? "rgba(125, 211, 252, 0.88)"
                  : "rgba(2, 132, 199, 0.82)"
            );
            ctx.strokeStyle = arcGrad;
            ctx.lineWidth = 2;
          } else {
            const alpha = 0.24 + (i / (mids.length - 1)) * 0.42;
            ctx.strokeStyle = t.dark
              ? `rgba(45, 212, 191, ${alpha.toFixed(2)})`
              : `rgba(13, 148, 136, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.35;
          }
          ctx.beginPath();
          ctx.moveTo(prevMx, baselineY - 40);
          ctx.quadraticCurveTo(ctrlX, arcY, mx, baselineY - 40);
          ctx.stroke();

          ctx.fillStyle = t.dark
            ? "rgba(45, 212, 191, 0.68)"
            : "rgba(13, 148, 136, 0.65)";
          ctx.beginPath();
          ctx.arc(prevMx, baselineY - 40, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (!t.isNotFound && mids.length >= 2) {
        const prevMid = mids[mids.length - 2];
        const prevFrac = (prevMid + 0.5 - camStart) / camSpan;
        if (prevFrac >= -0.15 && prevFrac <= 1.15) {
          const prevMx = padX + clamp(prevFrac, -0.06, 1.06) * innerW;
          const dist = Math.abs(midPx - prevMx);
          if (dist > 10) {
            const ctrlX = (prevMx + midPx) / 2;
            const arcY = clamp(48 - Math.min(34, dist * 0.24), 10, 48);

            ctx.save();
            const arcGrad = ctx.createLinearGradient(prevMx, 0, midPx, 0);
            arcGrad.addColorStop(
              0,
              t.dark ? "rgba(45, 212, 191, 0.22)" : "rgba(13, 148, 136, 0.22)"
            );
            arcGrad.addColorStop(
              1,
              t.dark ? "rgba(125, 211, 252, 0.85)" : "rgba(2, 132, 199, 0.78)"
            );
            ctx.strokeStyle = arcGrad;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(prevMx, baselineY - 40);
            ctx.quadraticCurveTo(ctrlX, arcY, midPx, baselineY - 40);
            ctx.stroke();

            if (prevMx >= padX - 4 && prevMx <= w - padX + 4) {
              ctx.fillStyle = t.dark
                ? "rgba(45, 212, 191, 0.6)"
                : "rgba(13, 148, 136, 0.55)";
              ctx.beginPath();
              ctx.arc(prevMx, baselineY - 40, 2.6, 0, Math.PI * 2);
              ctx.fill();
            }

            if (s.arcPulse > 0) {
              const p = s.arcPulse;
              const inv = 1 - p;
              const bx = inv * inv * prevMx + 2 * inv * p * ctrlX + p * p * midPx;
              const by =
                inv * inv * (baselineY - 40) +
                2 * inv * p * arcY +
                p * p * (baselineY - 40);
              const dropGrad = ctx.createRadialGradient(bx, by, 0, bx, by, 6);
              dropGrad.addColorStop(0, "#ffffff");
              dropGrad.addColorStop(0.45, t.isMatch ? emerald : amber);
              dropGrad.addColorStop(1, "rgba(0,0,0,0)");
              ctx.fillStyle = dropGrad;
              ctx.beginPath();
              ctx.arc(bx, by, 6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }

      if (s.hitPulse > 0) {
        for (let ring = 0; ring < 2; ring++) {
          const p = clamp(1 - s.hitPulse + ring * 0.22, 0, 1);
          const ringR = p * 44 + 6;
          const alpha = (1 - p) * (t.dark ? 0.78 : 0.68);
          ctx.save();
          ctx.strokeStyle = `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2 - ring * 0.6;
          ctx.beginPath();
          ctx.arc(midPx, baselineY - 34, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (moving) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        lastMs = 0;
      }
    };

    const wake = () => {
      if (!rafId) rafId = requestAnimationFrame(drawFrame);
    };
    wakeRef.current = wake;
    binResizeRef.current = resize;
    binDrawNowRef.current = () => {
      if (simRef.current.size.w > 0) drawFrame(performance.now());
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const remainRows =
    !curFrame || isNotFound || curFrame.low > curFrame.high
      ? 0
      : curFrame.high - curFrame.low + 1;
  const remainPctText = formatRatioPct(remainRows, safeN);

  const decision = curFrame?.decision;
  const midCountry = curFrame?.mid_country ?? "-";
  const comparisonPill =
    decision === "MATCH"
      ? `Cocok · "${midCountry}"`
      : decision === "LEFT"
        ? `"${target}" < "${midCountry}" → Kiri`
        : decision === "RIGHT"
          ? `"${target}" > "${midCountry}" → Kanan`
          : `Rentang habis`;

  const binaryScannerOptics: GlassOptics = {
    bendMode: "bezel",
    bendDepth: 0.62,
    refraction: 2.7,
    dispersion: 0.9,
    zoom: 1.22,
    rimShine: 0.92,
    rim: 1.3,
    reflection: 0.98,
    caustic: 0.82,
    mirror: 0.88,
    saturation: 2.05,
    shadow: 0.88,
    shadowSoftness: 1.85,
    shadowOffset: 0.65,
    borderColor: isMatch ? "#10b981" : dark ? "#fcd34d" : "#d97706",
    borderAlpha: isMatch ? 0.68 : dark ? 0.5 : 0.56,
    borderWidth: 1.15,
  };

  const midOptics: GlassOptics = {
    ...MID_CAPSULE_OPTICS,
    rim: 1.2,
    reflection: 0.95,
    caustic: 0.78,
    refraction: 1.5,
    dispersion: 0.22,
    tintColor: !dark
      ? isMatch
        ? "#ecfdf5"
        : isNotFound
          ? "#fff1f2"
          : "#fffbeb"
      : isMatch
        ? "#0c261d"
        : isNotFound
          ? "#291018"
          : "#261b0a",
    borderColor: !dark
      ? isMatch
        ? "#10b981"
        : isNotFound
          ? "#f43f5e"
          : "#f59e0b"
      : isMatch
        ? "#34d399"
        : isNotFound
          ? "#fb7185"
          : "#fbbf24",
    borderAlpha: 0.55,
  };

  return (
    <div className="relative flex shrink-0 flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white/55 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-md dark:border-white/[0.12] dark:bg-white/[0.04] dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.16)]">
      {/* Kilau spekular rim atas */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-x-8 top-0 z-10 h-px bg-gradient-to-r from-transparent ${
          isMatch ? "via-emerald-400/65" : isNotFound ? "via-rose-400/60" : "via-teal-400/65"
        } to-transparent`}
      />

      {/* Bar Status Ringkas */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] bg-white/35 px-3 dark:border-white/[0.08] dark:bg-white/[0.02]">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold leading-none shadow-2xs backdrop-blur-sm ${
              isMatch
                ? "border-emerald-500/45 bg-emerald-500/16 text-emerald-700 dark:text-emerald-300"
                : isNotFound
                  ? "border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                  : "border-teal-500/45 bg-teal-500/14 text-teal-700 dark:text-teal-300"
            }`}
          >
            {comparisonPill}
          </span>
          <span className="min-w-0 truncate font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            {isNotFound || !curFrame || curFrame.mid < 0
              ? `Kiri ${formatNumber(curFrame?.low ?? 0)} > Kanan ${formatNumber(
                  curFrame?.high ?? 0
                )}`
              : `Tengah #${formatNumber(curFrame.mid)}`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {showResetZoomBtn && (
            <Button
              type="button"
              onClick={() => setOverviewZoomOut((v) => !v)}
              className="shrink-0 cursor-pointer rounded-full border border-teal-500/35 bg-teal-500/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-teal-700 transition-colors hover:bg-teal-500/20 dark:border-teal-400/35 dark:bg-teal-400/14 dark:text-teal-300 dark:hover:bg-teal-400/22"
            >
              {overviewZoomOut ? "Zoom Fokus" : "Reset Zoom"}
            </Button>
          )}
          <span className="shrink-0 rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums dark:bg-white/[0.06]">
            {remainPctText} tersisa{zoomLabel ? ` · ${zoomLabel}` : isOverview ? " · 1×" : ""}
          </span>
        </div>
      </div>

      {/* Kanvas Prisma Kaca Cair (Data Terurut A -> Z) + Overlay Lensa WebGL2 Asli */}
      <div
        ref={hostRef}
        data-binary-stage=""
        className="relative h-[114px] w-full shrink-0 overflow-hidden bg-gradient-to-b from-white/25 to-transparent dark:from-white/[0.02] dark:to-transparent"
      >
        <canvas ref={canvasRef} className="block size-full" />
        <div
          ref={binLensElRef}
          aria-hidden
          data-glass-host=""
          className={`pointer-events-none absolute top-[6px] left-0 z-10 h-[98px] w-[26px] rounded-full border backdrop-blur-[1px] transition-opacity duration-200 will-change-transform ${
            isMatch
              ? "border-emerald-500/55 bg-emerald-400/14"
              : "border-amber-500/50 bg-white/20 dark:border-amber-300/45 dark:bg-white/10"
          }`}
        >
          <GlassLayer
            material="clear"
            backdrop="[data-binary-stage]"
            live={binLensLive}
            tint={dark ? 0.08 : 0.1}
            blur={0}
            swell={false}
            optics={binaryScannerOptics}
          />
        </div>
      </div>

      {/* Footer Strip Kiri / Tengah / Kanan Seragam di Atas Rel Kaca Buram */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-t border-black/[0.06] bg-black/[0.02] px-2.5 py-1 font-mono text-[10.5px] dark:border-white/[0.08] dark:bg-white/[0.025]">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden whitespace-nowrap">
          <div className="inline-flex min-w-0 items-center gap-1 rounded-full border border-black/[0.08] bg-white/45 p-0.5 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06),0_1px_0_rgba(255,255,255,0.75)] backdrop-blur-md dark:border-white/[0.11] dark:bg-white/[0.05] dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45),0_1px_0_rgba(255,255,255,0.08)]">
            <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[var(--text-secondary)]">
              Kiri <strong>{formatNumber(curFrame?.low ?? 0)}</strong>
            </span>

            <div
              data-glass-host=""
              className={`relative flex min-w-0 items-center rounded-full border px-3 py-0.5 font-semibold shadow-xs ${
                isMatch
                  ? "border-emerald-500/45 bg-emerald-500/18 text-emerald-900 dark:border-emerald-400/45 dark:bg-emerald-400/20 dark:text-emerald-200"
                  : isNotFound
                    ? "border-rose-500/45 bg-rose-500/16 text-rose-900 dark:border-rose-400/40 dark:bg-rose-400/18 dark:text-rose-200"
                    : "border-amber-500/45 bg-amber-500/16 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/18 dark:text-amber-200"
              }`}
            >
              <GlassLayer
                material="clear"
                tint={dark ? 0.34 : 0.38}
                blur={1.4}
                swell={false}
                optics={midOptics}
              />
              <span
                key={curFrame?.step ?? -1}
                data-glass-in=""
                className="relative z-10 truncate"
              >
                {curFrame && curFrame.mid >= 0
                  ? `Tengah #${formatNumber(curFrame.mid)} · "${curFrame.mid_country}"`
                  : "Tidak ditemukan"}
              </span>
            </div>

            <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[var(--text-secondary)]">
              Kanan <strong>{formatNumber(curFrame?.high ?? safeN - 1)}</strong>
            </span>
          </div>
          <span className="hidden shrink-0 rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] text-[var(--text-muted)] sm:inline dark:bg-white/[0.06]">
            {formatNumber(remainRows)} baris
          </span>
        </div>

        <span className="shrink-0 rounded-full border border-black/[0.07] bg-white/70 px-2.5 py-0.5 font-medium text-[var(--text-secondary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] tabular-nums dark:border-white/[0.1] dark:bg-white/[0.06] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          {formatDurationNs(timeNs)}
        </span>
      </div>
    </div>
  );
});
