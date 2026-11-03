import { ToolHub } from "@/components/tool-hub"

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-4 text-lg font-medium">Инженерный комбайн</h1>
      <ToolHub />
    </main>
  )
}