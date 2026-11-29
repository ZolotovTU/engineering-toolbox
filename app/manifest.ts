import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PROBE — инженерный инструмент и библиотека",
    short_name: "PROBE",
    description:
      "Офлайн-инструменты (protobuf, CRC, Modbus, калькуляторы) и облачная библиотека: справочник, карты регистров, ответы по документации.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    lang: "ru",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  }
}
