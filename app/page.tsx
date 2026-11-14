import { LandingCta } from "@/components/landing/cta"
import { LandingFeatures } from "@/components/landing/features"
import { LandingFooter } from "@/components/landing/footer"
import { LandingHero } from "@/components/landing/hero"
import { LandingPricing } from "@/components/landing/pricing"
import { LandingTrust } from "@/components/landing/trust"

export default function Home() {
  return (
    <main className="min-h-svh">
      <LandingHero />
      <LandingFeatures />
      <LandingTrust />
      <LandingPricing />
      <LandingCta />
      <LandingFooter />
    </main>
  )
}
