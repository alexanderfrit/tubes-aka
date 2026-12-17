export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.roundRect(x, y, Math.max(w, 0), Math.max(h, 0), rr)
}

let cachedFont = ''
/** The page's font stack, so canvas labels match the DOM. */
export function fontFamily() {
  if (!cachedFont && typeof document !== 'undefined') cachedFont = getComputedStyle(document.body).fontFamily
  return cachedFont || 'system-ui, sans-serif'
}

/** Slider-style track: flat inactive pill plus a flat accent fill ending at `fillEnd`. */
export function drawTrack(
  ctx: CanvasRenderingContext2D,
  o: {
    x: number
    y: number
    length: number
    height: number
    fillEnd: number
    track: string
    accent: string
    fillOpacity?: number
  },
) {
  const { x, y, length, height, fillEnd } = o
  roundRect(ctx, x, y - height / 2, length, height, height / 2)
  ctx.fillStyle = o.track
  ctx.fill()

  const end = Math.max(x + height, fillEnd)
  if (fillEnd <= x || (o.fillOpacity ?? 1) <= 0) return
  ctx.save()
  ctx.globalAlpha = o.fillOpacity ?? 1
  roundRect(ctx, x, y - height / 2, end - x, height, height / 2)
  ctx.fillStyle = o.accent
  ctx.fill()
  ctx.restore()
}

export type GlassGelTone = 'coral' | 'teal' | 'emerald' | 'amber' | 'spectrum'

const GEL_GRADIENTS: Record<GlassGelTone, { stops: [number, string][]; glow: string }> = {
  coral: {
    stops: [
      [0, 'rgba(225,72,91,0.72)'],
      [1, 'rgba(251,113,133,0.96)'],
    ],
    glow: 'rgba(244,63,94,0.34)',
  },
  teal: {
    stops: [
      [0, 'rgba(13,148,136,0.74)'],
      [1, 'rgba(45,212,191,0.96)'],
    ],
    glow: 'rgba(20,184,166,0.34)',
  },
  emerald: {
    stops: [
      [0, 'rgba(5,150,105,0.76)'],
      [1, 'rgba(52,211,153,0.96)'],
    ],
    glow: 'rgba(16,185,129,0.36)',
  },
  amber: {
    stops: [
      [0, 'rgba(217,119,6,0.76)'],
      [1, 'rgba(251,191,36,0.96)'],
    ],
    glow: 'rgba(245,158,11,0.36)',
  },
  spectrum: {
    stops: [
      [0, 'rgba(225,72,91,0.82)'],
      [0.52, 'rgba(14,165,233,0.84)'],
      [1, 'rgba(13,148,136,0.92)'],
    ],
    glow: 'rgba(56,189,248,0.28)',
  },
}

/** Concave glass tube track + glowing gel fill + specular meniscus matching GlassProgress. */
export function drawGlassGelTrack(
  ctx: CanvasRenderingContext2D,
  o: {
    x: number
    y: number
    length: number
    height: number
    fillEnd: number
    theme: 'light' | 'dark'
    tone: GlassGelTone
    fillOpacity?: number
  },
) {
  const { x, y, length, height, fillEnd, theme, tone } = o
  const top = y - height / 2
  const r = height / 2
  const isDark = theme === 'dark'

  // Subtle bottom outer rim highlight matching Tailwind shadow-[...,0_1px_0_rgba(...)]
  ctx.save()
  roundRect(ctx, x, top + 0.8, length, height, r)
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()

  // Recessed translucent glass tube background
  ctx.save()
  roundRect(ctx, x, top, length, height, r)
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.55)'
  ctx.fill()

  // Top inset shadow inside tube
  ctx.clip()
  const insetGrad = ctx.createLinearGradient(0, top, 0, top + Math.max(3, height * 0.55))
  insetGrad.addColorStop(0, isDark ? 'rgba(0,0,0,0.55)' : 'rgba(15,23,42,0.14)')
  insetGrad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = insetGrad
  ctx.fillRect(x, top, length, height)
  ctx.restore()

  // Tube hairline border
  ctx.save()
  roundRect(ctx, x + 0.5, top + 0.5, Math.max(0, length - 1), Math.max(0, height - 1), Math.max(0, r - 0.5))
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()

  const rawW = fillEnd - x
  const opacity = o.fillOpacity ?? 1
  if (rawW <= 0 || opacity <= 0) return

  const fillW = Math.min(length, Math.max(height, rawW))
  const gel = GEL_GRADIENTS[tone] ?? GEL_GRADIENTS.teal

  // Active glowing gel bar
  ctx.save()
  ctx.globalAlpha = opacity
  const grad = ctx.createLinearGradient(x, 0, x + fillW, 0)
  for (const [pos, col] of gel.stops) grad.addColorStop(pos, col)
  ctx.shadowColor = gel.glow
  ctx.shadowBlur = 8
  roundRect(ctx, x, top, fillW, height, r)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.restore()

  // Inner top specular highlight, bottom depth, and leading white meniscus
  ctx.save()
  ctx.globalAlpha = opacity
  roundRect(ctx, x, top, fillW, height, r)
  ctx.clip()

  ctx.fillStyle = 'rgba(255,255,255,0.58)'
  ctx.fillRect(x, top, fillW, 1)

  ctx.fillStyle = 'rgba(0,0,0,0.12)'
  ctx.fillRect(x, top + height - 1, fillW, 1)

  if (rawW / Math.max(length, 1) > 0.02) {
    const mx = Math.max(x + 2, x + fillW - 4.5)
    const mw = 3.5
    const mh = Math.max(2, height - 2)
    const menGrad = ctx.createLinearGradient(mx, 0, mx + mw, 0)
    menGrad.addColorStop(0, 'rgba(255,255,255,0)')
    menGrad.addColorStop(0.55, 'rgba(255,255,255,0.72)')
    menGrad.addColorStop(1, 'rgba(255,255,255,0.18)')
    roundRect(ctx, mx, top + 1, mw, mh, mw / 2)
    ctx.fillStyle = menGrad
    ctx.fill()
  }
  ctx.restore()
}

export function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  size: number,
  color: string,
  weight = 600,
) {
  ctx.font = `${weight} ${size}px ${fontFamily()}`
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, cx, cy + size * 0.04)
}

const pathCache = new Map<string, Path2D>()

/** Strokes one of the Icon set's 24 × 24 glyphs centered at (cx, cy). */
export function drawIcon(
  ctx: CanvasRenderingContext2D,
  shape: { paths: string[]; circles?: [number, number, number][] },
  cx: number,
  cy: number,
  size: number,
  color: string,
  strokeWidth = 2,
) {
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = strokeWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [x, y, r] of shape.circles ?? []) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (const d of shape.paths) {
    let p = pathCache.get(d)
    if (!p) {
      p = new Path2D(d)
      pathCache.set(d, p)
    }
    ctx.stroke(p)
  }
  ctx.restore()
}

/** Scales the slider's spatial optics (designed for a 120-unit lens) to another lens height. */
export function scaleOptics<T extends { refraction: number; restRefraction: number; bevelWidth: number; shadowSoftness: number; shadowOffset: number }>(
  o: T,
  k: number,
): T {
  return {
    ...o,
    refraction: o.refraction * k,
    restRefraction: o.restRefraction * k,
    bevelWidth: o.bevelWidth * k,
    shadowSoftness: o.shadowSoftness * k,
    shadowOffset: o.shadowOffset * k,
  }
}
