import type { Metadata, Viewport } from "next"

import "./globals.css"
import { MotionProvider } from "@/components/motion-provider"
import { PwaRegister } from "@/components/pwa-register"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: {
    default: "PROBE",
    template: "%s · PROBE",
  },
  description:
    "Офлайн-инструменты для embedded: protobuf, CRC, Modbus RTU, калькуляторы. Плюс облачный справочник, карты регистров и ответы по документации с источниками.",
}

export const viewport: Viewport = {
  themeColor: "#0f766e",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="ru"
      suppressHydrationWarning
      className={cn("antialiased", "font-sans")}
    >
      <body>
        <PwaRegister />
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <ThemeProvider>
          <MotionProvider>{children}</MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
