const TABS = ["Protobuf", "CRC", "Modbus RTU", "Калькуляторы"] as const

const CRC_ROWS = [
  ["CRC-16/Modbus", "0B C4", "C4 0B"],
  ["CRC-16/ARC", "10 C4", "C4 10"],
  ["CRC-32", "D3 30 69 FA", "FA 69 30 D3"],
] as const

/**
 * Decorative mock of the toolbox window used on the landing page.
 * Values are real CRC results for the shown frame.
 */
export function AppPreview() {
  return (
    <div aria-hidden className="relative mt-14 w-full max-w-3xl">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary/5 blur-2xl" />
      <div className="overflow-hidden rounded-2xl border bg-card text-left shadow-2xl shadow-foreground/10">
        <div className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5">
          <span className="size-2 rounded-full bg-destructive/60" />
          <span className="size-2 rounded-full bg-chart-1" />
          <span className="size-2 rounded-full bg-primary/60" />
          <span className="ml-2 text-[0.7rem] text-muted-foreground">
            engineering-toolbox / CRC
          </span>
        </div>

        <div className="grid sm:grid-cols-[9rem_1fr]">
          <div className="hidden border-r p-2 sm:block">
            {TABS.map((tab) => (
              <div
                key={tab}
                className={
                  tab === "CRC"
                    ? "rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary"
                    : "rounded-md px-2.5 py-1.5 text-xs text-muted-foreground"
                }
              >
                {tab}
              </div>
            ))}
          </div>

          <div className="min-w-0 p-4">
            <div className="text-[0.7rem] text-muted-foreground">
              Входные байты
            </div>
            <div className="mt-1 rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs">
              01 03 00 00 00 02
            </div>

            <div className="mt-3 flex items-center gap-2 text-[0.7rem]">
              <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                CRC: OK
              </span>
              <span className="text-muted-foreground">9 алгоритмов</span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-[0.7rem] whitespace-nowrap">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="text-left font-medium">Алгоритм</th>
                    <th className="text-right font-medium">BE</th>
                    <th className="text-right font-medium">LE</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {CRC_ROWS.map(([name, be, le]) => (
                    <tr key={name} className="border-t">
                      <td className="py-1.5 pr-3">{name}</td>
                      <td className="py-1.5 text-right">{be}</td>
                      <td className="py-1.5 text-right text-muted-foreground">
                        {le}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
