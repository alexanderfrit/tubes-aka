import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

import type { GlassViewHandle, GlassViewSpec, GlassViewStats } from './runtime'

type GlassRuntime = Awaited<ReturnType<typeof import('./runtime').getGlassRuntime>>
let cachedRuntime: GlassRuntime | null = null
const runtimePromise: Promise<GlassRuntime> | null =
  typeof window !== 'undefined'
    ? import('./runtime').then(async ({ getGlassRuntime }) => {
        const rt = await getGlassRuntime()
        cachedRuntime = rt
        return rt
      })
    : null

/**
 * Registers a canvas with the shared glass renderer. Preloads runtime once so tab switches
 * mount immediately without waiting for dynamic chunk resolution.
 */
export function useGlassCanvas(spec: GlassViewSpec) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const specRef = useRef(spec)
  specRef.current = spec
  const handle = useRef<GlassViewHandle | null>(null)

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !runtimePromise) return
    let disposed = false

    const bindRuntime = (rt: GlassRuntime) => {
      rt.createView(canvas, () => specRef.current)
        .then((view) => {
          if (disposed) view.dispose()
          else handle.current = view
        })
        .catch((error) => console.warn('Liquid glass renderer unavailable', error))
    }

    if (cachedRuntime) {
      bindRuntime(cachedRuntime)
    } else {
      runtimePromise
        .then((rt) => {
          if (!disposed) bindRuntime(rt)
        })
        .catch((error) => console.warn('Liquid glass renderer unavailable', error))
    }

    return () => {
      disposed = true
      handle.current?.dispose()
      handle.current = null
    }
  }, [])

  // Any React render (new props, theme, size) repaints once.
  useEffect(() => {
    handle.current?.invalidate()
  })

  const invalidate = useCallback(() => handle.current?.invalidate(), [])
  /** Running totals of GPU passes for this canvas (zero until the renderer is up). */
  const stats = useCallback((): GlassViewStats => handle.current?.stats() ?? { renders: 0, ms: 0 }, [])
  return { canvasRef, invalidate, stats }
}
