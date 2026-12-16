import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PROBE — инженерный инструмент и AI-проверка схем",
    short_name: "PROBE",
    description:
      "Офлайн-инструменты (protobuf, CRC, Modbus, калькуляторы) и AI-проверка электрических схем после входа.",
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
