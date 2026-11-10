"use client"

import dynamic from "next/dynamic"
import Image from "next/image"
import { useSyncExternalStore } from "react"

const PcbModel = dynamic(
  () => import("@/components/landing/pcb-model").then((mod) => mod.PcbModel),
  { ssr: false }
)

function useMedia(query: string) {
  return useSyncExternalStore(
    (callback) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", callback)
      return () => media.removeEventListener("change", callback)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
}

let webglSupport: boolean | null = null

function getWebGlSupport() {
  if (webglSupport !== null) return webglSupport
  try {
    const canvas = document.createElement("canvas")
    webglSupport = Boolean(
      canvas.getContext("webgl2") || canvas.getContext("webgl")
    )
  } catch {
    webglSupport = false
  }
  return webglSupport
}

function subscribeToNothing() {
  return () => {}
}

type PcbVisualProps = {
  className?: string
}

/**
 * Decorative PCB visual for the landing hero.
 * - Desktop only.
 * - Animated WebGL when available and motion is allowed.
 * - Static transparent PNG otherwise (reduced motion / no WebGL).
 */
export function PcbVisual({ className }: PcbVisualProps) {
  const isDesktop = useMedia("(min-width: 1024px)")
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)")
  const webgl = useSyncExternalStore(
    subscribeToNothing,
    getWebGlSupport,
    () => false
  )

  if (!isDesktop) return null

  return (
    <div className={className} aria-hidden>
      {reducedMotion || !webgl ? (
        <Image
          src="/models/pcb-color.png"
          alt=""
          width={1200}
          height={800}
          className="h-auto w-full"
        />
      ) : (
        <PcbModel />
      )}
    </div>
  )
}
