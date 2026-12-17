import {
  Meter,
  MeterIndicator,
  MeterTrack,
} from "@ui-sdk/react/meter";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@ui-sdk/react/progress";

export type GlassGaugeTone = "coral" | "teal" | "emerald" | "amber" | "spectrum";
export type GlassGaugeSize = "sm" | "md";

interface BaseGaugeProps {
  value: number;
  max?: number;
  min?: number;
  tone?: GlassGaugeTone;
  size?: GlassGaugeSize;
  "aria-label": string;
  className?: string;
}

const TRACK_CLASSES: Record<GlassGaugeSize, string> = {
  sm: "relative h-2 w-full overflow-hidden rounded-full border border-black/[0.08] bg-white/55 shadow-[inset_0_1px_2.5px_rgba(15,23,42,0.13),0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.12] dark:bg-white/[0.07] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.55),0_1px_0_rgba(255,255,255,0.08)]",
  md: "relative h-2.5 w-full overflow-hidden rounded-full border border-black/[0.08] bg-white/55 shadow-[inset_0_1px_2.5px_rgba(15,23,42,0.13),0_1px_0_rgba(255,255,255,0.75)] dark:border-white/[0.12] dark:bg-white/[0.07] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.55),0_1px_0_rgba(255,255,255,0.08)]",
};

const GEL_STYLES: Record<GlassGaugeTone, { background: string; glow: string }> = {
  coral: {
    background:
      "linear-gradient(90deg, rgba(225,72,91,0.72) 0%, rgba(251,113,133,0.96) 100%)",
    glow: "rgba(244,63,94,0.34)",
  },
  teal: {
    background:
      "linear-gradient(90deg, rgba(13,148,136,0.74) 0%, rgba(45,212,191,0.96) 100%)",
    glow: "rgba(20,184,166,0.34)",
  },
  emerald: {
    background:
      "linear-gradient(90deg, rgba(5,150,105,0.76) 0%, rgba(52,211,153,0.96) 100%)",
    glow: "rgba(16,185,129,0.36)",
  },
  amber: {
    background:
      "linear-gradient(90deg, rgba(217,119,6,0.76) 0%, rgba(251,191,36,0.96) 100%)",
    glow: "rgba(245,158,11,0.36)",
  },
  spectrum: {
    background:
      "linear-gradient(90deg, rgba(225,72,91,0.82) 0%, rgba(14,165,233,0.84) 52%, rgba(13,148,136,0.92) 100%)",
    glow: "rgba(56,189,248,0.28)",
  },
};

function gelStyle(tone: GlassGaugeTone) {
  const { background, glow } = GEL_STYLES[tone];
  return {
    background,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.58), inset 0 -1px 1px rgba(0,0,0,0.12), 0 0 8px ${glow}`,
  };
}

/**
 * Progress bar berkilau gel Liquid Glass berbasis @ui-sdk/react/progress.
 * Merender trek tabung kaca cekung dengan isi gel bercahaya & meniskus spekular.
 */
export function GlassProgress({
  value,
  max = 100,
  min = 0,
  tone = "teal",
  size = "sm",
  "aria-label": ariaLabel,
  className = "",
}: BaseGaugeProps) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <Progress
      value={value}
      min={min}
      max={max}
      aria-label={ariaLabel}
      className={`block w-full ${className}`}
    >
      <ProgressTrack className={TRACK_CLASSES[size]}>
        <ProgressIndicator
          className="relative h-full rounded-full transition-[width] duration-250 ease-out"
          style={gelStyle(tone)}
        >
          {pct > 2 && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-px right-0.5 bottom-px w-1.5 rounded-full bg-white/65 blur-[0.4px]"
            />
          )}
        </ProgressIndicator>
      </ProgressTrack>
    </Progress>
  );
}

/**
 * Meter proporsi Liquid Glass berbasis @ui-sdk/react/meter untuk perbandingan besaran.
 */
export function GlassMeter({
  value,
  max = 100,
  min = 0,
  tone = "spectrum",
  size = "sm",
  "aria-label": ariaLabel,
  className = "",
}: BaseGaugeProps) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <Meter
      value={value}
      min={min}
      max={max}
      aria-label={ariaLabel}
      className={`block w-full ${className}`}
    >
      <MeterTrack data-glass-lens-fg="" className={TRACK_CLASSES[size]}>
        <MeterIndicator
          className="relative h-full rounded-full transition-[width] duration-500 ease-out"
          style={gelStyle(tone)}
        >
          {pct > 2 && (
            <span
              aria-hidden
              className="pointer-events-none absolute top-px right-0.5 bottom-px w-1.5 rounded-full bg-white/60 blur-[0.4px]"
            />
          )}
        </MeterIndicator>
      </MeterTrack>
    </Meter>
  );
}
