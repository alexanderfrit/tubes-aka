import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip";
import { useState, type ReactElement } from "react";

import { GlassLayer, type GlassOptics } from "@/components/liquid-glass";

interface GlassTooltipProps {
  label: string;
  shortcut?: string;
  side?: "top" | "bottom" | "left" | "right";
  delay?: number;
  children: ReactElement;
}

const TOOLTIP_OPTICS: GlassOptics = {
  bendMode: "radial",
  borderColor: "#000000",
  borderAlpha: 0.08,
  borderWidth: 0.4,
  saturation: 1.4,
  light: 0.35,
  cursorLight: false,
  shadow: 0,
  dark: {
    tintColor: "#141824",
    borderColor: "#ffffff",
    borderAlpha: 0.25,
  },
};

export function GlassTooltip({
  label,
  shortcut,
  side = "top",
  delay = 220,
  children,
}: GlassTooltipProps) {
  const [glassActive, setGlassActive] = useState(false);

  return (
    <Tooltip
      delay={delay}
      onOpenChange={(open) => {
        if (open) setGlassActive(true);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) setGlassActive(false);
      }}
    >
      <TooltipTrigger render={children} />
      <TooltipContent
        data-glass-host=""
        data-glass-skip=""
        side={side}
        sideOffset={8}
        className="pointer-events-none z-50 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-neutral-900 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/85 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
      >
        {glassActive && (
          <GlassLayer
            material="clear"
            tint={0.78}
            blur={6}
            swell={false}
            optics={TOOLTIP_OPTICS}
          />
        )}
        <span>{label}</span>
        {shortcut && (
          <TooltipShortcut
            shortcut={shortcut}
            className="rounded bg-current/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold opacity-75"
          />
        )}
      </TooltipContent>
    </Tooltip>
  );
}
