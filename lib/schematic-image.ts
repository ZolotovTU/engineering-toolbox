// Client-side schematic image preparation: validation, limit fitting and
// canvas downscale before sending one image to /schematic-check. Limits match
// docs/schematic-check/PLAN.md: <= 3 MB, long side <= 4096 px, <= 12 MP.

export const SCHEMATIC_MAX_BYTES = 3 * 1024 * 1024
export const SCHEMATIC_MAX_SIDE = 4096
export const SCHEMATIC_MAX_PIXELS = 12_000_000
export const SCHEMATIC_MAX_INPUT_BYTES = 50 * 1024 * 1024

export const SCHEMATIC_MEDIA_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const

export type SchematicMediaType = (typeof SCHEMATIC_MEDIA_TYPES)[number]

export type ImageDimensions = {
  width: number
  height: number
}

export type PreparedSchematicImage = {
  imageBase64: string
  mediaType: SchematicMediaType
  width: number
  height: number
  bytes: number
  previewUrl: string
}

export function validateSchematicFile(file: {
  type: string
  size: number
}): string | null {
  if (!SCHEMATIC_MEDIA_TYPES.includes(file.type as SchematicMediaType)) {
    return "Поддерживаются изображения PNG, JPG и WebP."
  }
  if (file.size <= 0) return "Файл пустой."
  if (file.size > SCHEMATIC_MAX_INPUT_BYTES) {
    return "Файл слишком большой: максимум 50 МБ до сжатия."
  }
  return null
}

export function fitImageSize(
  width: number,
  height: number,
  maxSide = SCHEMATIC_MAX_SIDE,
  maxPixels = SCHEMATIC_MAX_PIXELS
): ImageDimensions | null {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null
  }
  const scale = Math.min(
    1,
    maxSide / Math.max(width, height),
    Math.sqrt(maxPixels / (width * height))
  )
  if (scale >= 1) {
    return { width: Math.round(width), height: Math.round(height) }
  }
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("Не удалось прочитать файл."))
    reader.onload = () => {
      const result = String(reader.result ?? "")
      resolve(result.slice(result.indexOf(",") + 1))
    }
    reader.readAsDataURL(blob)
  })
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

function actualMediaType(
  blob: Blob | null,
  fallback: SchematicMediaType
): SchematicMediaType {
  const type = blob?.type
  return SCHEMATIC_MEDIA_TYPES.includes(type as SchematicMediaType)
    ? (type as SchematicMediaType)
    : fallback
}

export async function prepareSchematicImage(
  file: File
): Promise<PreparedSchematicImage> {
  const error = validateSchematicFile(file)
  if (error) throw new Error(error)

  const bitmap = await createImageBitmap(file)
  try {
    const dimensions = fitImageSize(bitmap.width, bitmap.height)
    if (!dimensions) throw new Error("Некорректные размеры изображения.")
    const canvas = document.createElement("canvas")
    canvas.width = dimensions.width
    canvas.height = dimensions.height
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Браузер не поддерживает обработку изображений.")
    context.fillStyle = "#ffffff"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    let blob = await canvasToBlob(canvas, "image/png")
    let mediaType = actualMediaType(blob, "image/png")
    if (!blob || blob.size > SCHEMATIC_MAX_BYTES) {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.9)
      mediaType = actualMediaType(blob, "image/jpeg")
    }
    if (!blob || blob.size > SCHEMATIC_MAX_BYTES) {
      blob = await canvasToBlob(canvas, "image/webp", 0.9)
      mediaType = actualMediaType(blob, "image/webp")
    }
    if (!blob || blob.size > SCHEMATIC_MAX_BYTES) {
      throw new Error(
        "Изображение больше 3 МБ даже после сжатия — уменьшите или обрежьте схему."
      )
    }
    return {
      imageBase64: await blobToBase64(blob),
      mediaType,
      width: canvas.width,
      height: canvas.height,
      bytes: blob.size,
      previewUrl: URL.createObjectURL(blob),
    }
  } finally {
    bitmap.close()
  }
}
