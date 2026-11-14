/**
 * Modbus RTU request layout: one byte per cell, two-byte fields bracketed.
 * The CRC field is tinted because it is the part the tool computes/validates.
 */
export function ModbusFrameSchema({
  bytes,
  className,
}: {
  bytes?: string[]
  className?: string
}) {
  const cell = 34
  const startX = 12
  const y = 36
  const h = 30

  const fields = [
    { label: "slave", from: 0, to: 1 },
    { label: "fn", from: 1, to: 2 },
    { label: "адрес", from: 2, to: 4 },
    { label: "кол-во/знач.", from: 4, to: 6 },
    { label: "CRC (LE)", from: 6, to: 8 },
  ]

  return (
    <svg
      viewBox="0 0 300 100"
      role="img"
      aria-label="Схема кадра Modbus RTU: slave, функция, адрес, значение, CRC"
      className={
        "h-auto w-full rounded-lg border bg-muted/20 text-muted-foreground " +
        (className ?? "")
      }
    >
      <title>Кадр Modbus RTU: поля запроса</title>

      {/* CRC tint: computed/checked part */}
      <rect
        x={startX + 6 * cell}
        y={y}
        width={2 * cell}
        height={h}
        className="fill-primary/10"
      />

      {/* byte cells and values */}
      <g stroke="currentColor" strokeWidth="1" fill="none">
        {Array.from({ length: 8 }, (_, index) => (
          <rect
            key={index}
            x={startX + index * cell}
            y={y}
            width={cell}
            height={h}
            className="text-foreground"
          />
        ))}
      </g>
      {Array.from({ length: 8 }, (_, index) => (
        <text
          key={index}
          x={startX + index * cell + cell / 2}
          y={y + h / 2 + 3}
          textAnchor="middle"
          stroke="none"
          className={
            "fill-current font-mono text-[9px] " +
            (index >= 6 ? "text-primary" : "text-foreground")
          }
        >
          {bytes?.[index] ?? "—"}
        </text>
      ))}

      {/* field brackets */}
      {fields.map((field) => {
        const x1 = startX + field.from * cell
        const x2 = startX + field.to * cell
        const tinted = field.label === "CRC (LE)"
        return (
          <g
            key={field.label}
            stroke="currentColor"
            strokeWidth="0.8"
            fill="none"
          >
            <path
              d={`M${x1 + 3} ${y - 5} H${x2 - 3}`}
              className={tinted ? "text-primary" : ""}
            />
            <path d={`M${x1 + 3} ${y - 5} V${y - 2}`} />
            <path d={`M${x2 - 3} ${y - 5} V${y - 2}`} />
            <text
              x={(x1 + x2) / 2}
              y={y - 9}
              textAnchor="middle"
              stroke="none"
              className={
                "fill-current font-mono text-[7.5px] " +
                (tinted ? "text-primary" : "")
              }
            >
              {field.label}
            </text>
          </g>
        )
      })}

      {/* byte offsets */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
        <text
          key={index}
          x={startX + index * cell + cell / 2}
          y={y + h + 11}
          textAnchor="middle"
          className="fill-current font-mono text-[7px]"
          stroke="none"
        >
          {index}
        </text>
      ))}

      <text
        x={startX}
        y={94}
        className="fill-current font-mono text-[7.5px]"
        stroke="none"
      >
        байты 0–7 · CRC считается по первым шести
      </text>
    </svg>
  )
}
