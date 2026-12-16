import { describe, it } from "node:test"
import assert from "node:assert/strict"

import {
  fitImageSize,
  validateSchematicFile,
  SCHEMATIC_MAX_PIXELS,
  SCHEMATIC_MAX_SIDE,
} from "../../lib/schematic-image.ts"

describe("validateSchematicFile", () => {
  it("accepts png, jpeg and webp within limits", () => {
    assert.equal(validateSchematicFile({ type: "image/png", size: 1000 }), null)
    assert.equal(validateSchematicFile({ type: "image/jpeg", size: 1000 }), null)
    assert.equal(validateSchematicFile({ type: "image/webp", size: 1000 }), null)
  })

  it("rejects unsupported types, empty and huge files", () => {
    assert.match(
      validateSchematicFile({ type: "image/gif", size: 1000 }) ?? "",
      /PNG, JPG/
    )
    assert.match(validateSchematicFile({ type: "image/png", size: 0 }) ?? "", /пустой/)
    assert.match(
      validateSchematicFile({ type: "image/png", size: 51 * 1024 * 1024 }) ?? "",
      /50 МБ/
    )
  })
})

describe("fitImageSize", () => {
  it("keeps images within limits unchanged", () => {
    assert.deepEqual(fitImageSize(1064, 844), { width: 1064, height: 844 })
    assert.deepEqual(fitImageSize(4096, 1024), { width: 4096, height: 1024 })
  })

  it("downscales by long side", () => {
    assert.deepEqual(fitImageSize(8192, 4096), { width: 4096, height: 2048 })
  })

  it("downscales by total pixel budget and keeps aspect ratio", () => {
    const size = fitImageSize(5000, 5000)
    assert.ok(size)
    assert.ok(size.width <= SCHEMATIC_MAX_SIDE)
    assert.ok(size.width * size.height <= SCHEMATIC_MAX_PIXELS)
    // Both sides would fit 4096 px individually, so the pixel budget must cap it.
    assert.ok(size.width < SCHEMATIC_MAX_SIDE)
    assert.ok(Math.abs(size.width / size.height - 1) < 0.01)
  })

  it("rejects non-positive and non-finite dimensions", () => {
    assert.equal(fitImageSize(0, 100), null)
    assert.equal(fitImageSize(-10, 100), null)
    assert.equal(fitImageSize(Number.NaN, 100), null)
    assert.equal(fitImageSize(Number.POSITIVE_INFINITY, 100), null)
  })
})
