import { LandingFeatures } from "@/components/landing/features"
import { LandingFooter } from "@/components/landing/footer"
import { LandingHero } from "@/components/landing/hero"

export default function Home() {
  return (
    <div className="min-h-svh">
      <LandingHero />
      <LandingFeatures />
      <LandingFooter />
    </div>
  )
}
