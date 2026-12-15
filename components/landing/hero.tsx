"use client"

import { useRef } from "react"
import Link from "next/link"
import { ArrowRight, Check, Wrench } from "lucide-react"
import { gsap } from "gsap"
import { SplitText } from "gsap/SplitText"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { useGSAP } from "@gsap/react"

import { AppPreview } from "@/components/landing/app-preview"
import { PcbVisual } from "@/components/landing/pcb-visual"
import { Button } from "@/components/ui/button"

const HIGHLIGHTS = [
  "Инструменты без входа",
  "Hex-дампы не уходят на сервер",
  "Работает в тёмной теме",
]

export function LandingHero() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      gsap.registerPlugin(SplitText, ScrollTrigger)
      const mm = gsap.matchMedia()

      // Title: line-by-line mask reveal, any screen size.
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const split = SplitText.create(".hero-title", {
          type: "lines",
          mask: "lines",
        })
        gsap.from(split.lines, {
          yPercent: 100,
          opacity: 0,
          duration: 0.7,
          stagger: 0.08,
          ease: "power3.out",
        })
        return () => split.revert()
      })

      // Parallax: desktop only, small offset so the copy never drifts away.
      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const tween = gsap.to(".hero-copy", {
            yPercent: -12,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          })
          return () => {
            tween.kill()
          }
        }
      )

      return () => mm.revert()
    },
    { scope: root }
  )

  return (
    <section ref={root} className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 0%, black, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 0%, black, transparent 75%)",
        }}
      />

      <header className="fixed inset-x-0 top-4 z-50 mx-auto w-fit">
        <div className="flex items-center gap-3 rounded-full bg-background/70 py-1.5 pr-1.5 pl-2 shadow-sm ring-1 ring-foreground/10 backdrop-blur">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-full px-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-background">
              <Wrench className="size-3.5" />
            </span>
            <span className="font-mono text-xs font-medium tracking-tight">
              PROBE
            </span>
          </Link>
          <Link
            href="/schematic"
            className="inline-flex items-center rounded-full px-2 py-1 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Проверка схем
          </Link>
          <Button
            nativeButton={false}
            size="sm"
            className="font-mono"
            render={
              <Link href="/tools">
                Открыть
                <ArrowRight />
              </Link>
            }
          />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl gap-10 px-6 pt-32 pb-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div className="hero-copy text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card/60 px-3 py-1 font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
            <span className="size-1.5 rounded-full bg-success" />
            Protobuf · CRC · Modbus RTU · Калькуляторы · ОУ · Проверка схем
          </div>

          <h1 className="hero-title mt-6 max-w-xl font-mono text-4xl font-medium tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
            PROBE
          </h1>

          <p className="mt-5 max-w-xl text-base text-balance text-muted-foreground sm:text-lg">
            Hex, контрольные суммы, кадры Modbus RTU и электронные расчёты —
            локально в браузере. AI-проверка электрических схем — в облаке
            после входа.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Button
              nativeButton={false}
              size="lg"
              className="h-10 px-5 text-sm"
              render={
                <Link href="/tools">
                  Открыть инструменты
                  <ArrowRight />
                </Link>
              }
            />
            <Button
              nativeButton={false}
              size="lg"
              variant="outline"
              className="h-10 px-5 text-sm"
              render={<Link href="#features">Что внутри</Link>}
            />
            <Button
              nativeButton={false}
              size="lg"
              variant="outline"
              className="h-10 px-5 text-sm"
              render={<Link href="/schematic">Проверка схем</Link>}
            />
          </div>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[0.7rem] text-muted-foreground lg:justify-start">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="size-3.5 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <PcbVisual className="relative aspect-3/2 w-full" />
      </div>

      <div className="mx-auto w-full max-w-5xl px-6 pb-20">
        <AppPreview />
      </div>
    </section>
  )
}
