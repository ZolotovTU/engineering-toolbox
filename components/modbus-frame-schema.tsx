/**
 * Modbus RTU frame layout. A request is fixed: slave, fn, addr, value, CRC.
 * A response is dynamic: slave, fn, byte count, data bytes, CRC.
 * The CRC pair is tinted because it is the part the tool computes/validates.
 */
export function ModbusFrameSchema({
  bytes,
  kind = "request",
  className,
}: {
  bytes?: string[]
  kind?: "request" | "response"
  className?: string
}) {
  const isResponse = kind === "response"
  const list = bytes ?? []
  const total = isResponse ? Math.max(list.length, 5) : 8
  const cell = Math.min(34, 272 / total)
  const width = cell * total
  const startX = (300 - width) / 2
  const y = 36
  const h = 30

  const fields = isResponse
    ? [
        { label: "slave", from: 0, to: 1 },
        { label: "fn", from: 1, to: 2 },
        { label: "счётчик", from: 2, to: 3 },
        { label: "данные", from: 3, to: Math.max(total - 2, 3) },
        { label: "CRC (LE)", from: Math.max(total - 2, 3), to: total },
      ]
    : [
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
      aria-label={
        isResponse
          ? "Схема ответа Modbus RTU: slave, функция, счётчик, данные, CRC"
          : "Схема кадра Modbus RTU: slave, функция, адрес, значение, CRC"
      }
      className={
        "h-auto w-full rounded-lg border bg-muted/20 text-muted-foreground " +
        (className ?? "")
      }
    >
      <title>
        {isResponse
          ? "Ответ Modbus RTU: поля"
          : "Кадр Modbus RTU: поля запроса"}
      </title>

      {/* CRC tint: computed/checked part */}
      <rect
        x={startX + Math.max(total - 2, 3) * cell}
        y={y}
        width={Math.min(2, total - Math.max(total - 2, 3)) * cell}
        height={h}
        className="fill-primary/10"
      />

      {/* byte cells and values */}
      <g stroke="currentColor" strokeWidth="1" fill="none">
        {Array.from({ length: total }, (_, index) => (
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
      {Array.from({ length: total }, (_, index) => (
        <text
          key={index}
          x={startX + index * cell + cell / 2}
          y={y + h / 2 + 3}
          textAnchor="middle"
          stroke="none"
          className={
            "fill-current font-mono text-[9px] " +
            (index >= total - 2 ? "text-primary" : "text-foreground")
          }
        >
          {list[index] ?? "—"}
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
      {Array.from({ length: total }, (_, index) => (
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
        {isResponse
          ? "ответ · CRC проверяется по всем байтам до него"
          : "запрос · CRC считается по первым шести"}
      </text>
    </svg>
  )
}
