import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from "@ui-sdk/react/resizable";
import { useEffect, useState, type ReactNode } from "react";

import { GlassLayer, type GlassOptics } from "@/components/liquid-glass";

interface GlassResizableSplitProps {
  left: ReactNode;
  right: ReactNode;
  autoSaveId?: string;
  defaultLeft?: number;
  minLeft?: number;
  minRight?: number;
  leftAriaLabel?: string;
}

const HANDLE_OPTICS: GlassOptics = {
  refraction: 1.2,
  rim: 0.9,
  shadow: 0.6,
};

export function GlassResizableSplit({
  left,
  right,
  autoSaveId,
  defaultLeft = 50,
  minLeft = 30,
  minRight = 30,
  leftAriaLabel = "Atur lebar pembagian panel",
}: GlassResizableSplitProps) {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 1024px)").matches
      : true
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (!isDesktop) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex min-h-0 flex-col">{left}</div>
        <div className="flex min-h-0 flex-col">{right}</div>
      </div>
    );
  }

  return (
    <Resizable
      orientation="horizontal"
      autoSaveId={autoSaveId}
      className="flex min-h-0 flex-1 items-stretch"
    >
      <ResizablePanel
        id="left"
        defaultSize={defaultLeft}
        minSize={minLeft}
        className="flex min-h-0 min-w-0 flex-col"
      >
        {left}
      </ResizablePanel>

      <ResizableHandle
        aria-label={leftAriaLabel}
        className="group/split relative flex w-4 shrink-0 cursor-col-resize touch-none items-center justify-center outline-none select-none focus-visible:outline-none"
      >
        <div
          aria-hidden
          className="h-full w-px bg-[var(--border-hairline)] transition-colors group-data-[hovering]/split:bg-teal-500/50 group-data-[dragging]/split:bg-teal-500"
        />
        <div
          data-glass-host=""
          className="pointer-events-none absolute flex h-12 w-2.5 items-center justify-center rounded-full border border-black/10 bg-white/70 shadow-xs backdrop-blur-sm transition-transform duration-150 group-hover/split:scale-110 group-data-[dragging]/split:scale-125 group-focus-visible/split:ring-2 group-focus-visible/split:ring-[#3291FF] dark:border-white/15 dark:bg-white/15"
        >
          <GlassLayer material="clear" tint={0.68} blur={4} optics={HANDLE_OPTICS} />
          <span className="relative z-10 h-5 w-0.5 rounded-full bg-current opacity-35" />
        </div>
      </ResizableHandle>

      <ResizablePanel
        id="right"
        defaultSize={100 - defaultLeft}
        minSize={minRight}
        className="flex min-h-0 min-w-0 flex-col"
      >
        {right}
      </ResizablePanel>
    </Resizable>
  );
}
