import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Проверка схем",
}

export default function SchematicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children
}
