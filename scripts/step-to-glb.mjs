// STEP (AP242) -> GLB with colors.
// Colored meshes keep their STEP color; uncolored shells are classified as
// copper, silkscreen or graphite by size/height, then exported as a GLB.
import fs from "node:fs"
import path from "node:path"
import * as THREE from "three"
import occtimportjs from "occt-import-js"
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js"

globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer
      this.onloadend?.()
    })
  }
}

const input = process.argv[2]
const output = process.argv[3]

if (!input || !output) {
  console.error("usage: node scripts/step-to-glb.mjs <input.stp> <output.glb>")
  process.exit(1)
}

const COPPER = 0xb08d57
const SILK = 0xe5e7eb
const GRAPHITE = 0x1f2937

const materials = new Map()

function getMaterial(color, kind) {
  const key = `${kind}:${color.getHexString()}`
  let material = materials.get(key)
  if (material) return material

  const params = { color }
  if (kind === "copper") {
    params.metalness = 0.65
    params.roughness = 0.35
  } else if (kind === "silk") {
    params.metalness = 0
    params.roughness = 0.8
  } else if (kind === "graphite") {
    params.metalness = 0.15
    params.roughness = 0.55
  } else {
    params.metalness = 0.1
    params.roughness = 0.5
  }

  material = new THREE.MeshStandardMaterial(params)
  materials.set(key, material)
  return material
}

function getBounds(meshes) {
  const box = new THREE.Box3()
  for (const mesh of meshes) {
    const positions = mesh.attributes.position.array
    for (let i = 0; i < positions.length; i += 3) {
      box.expandByPoint(
        new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2])
      )
    }
  }
  return box
}

function classify(mesh) {
  if (mesh.color) {
    const color = new THREE.Color().setRGB(
      mesh.color[0],
      mesh.color[1],
      mesh.color[2],
      THREE.SRGBColorSpace
    )
    return { color, kind: "colored" }
  }

  const positions = mesh.attributes.position.array
  let minX = Infinity
  let minY = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let maxZ = -Infinity
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]
    const y = positions[i + 1]
    const z = positions[i + 2]
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (z < minZ) minZ = z
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
    if (z > maxZ) maxZ = z
  }

  const sizeX = maxX - minX
  const sizeY = maxY - minY
  const sizeZ = maxZ - minZ

  if (sizeX > 20 || sizeY > 20) {
    return { color: new THREE.Color(COPPER), kind: "copper" }
  }
  if (sizeZ < 0.03 && minZ > 0.02) {
    return { color: new THREE.Color(SILK), kind: "silk" }
  }
  if (sizeZ > 0.2) {
    return { color: new THREE.Color(GRAPHITE), kind: "graphite" }
  }
  return { color: new THREE.Color(COPPER), kind: "copper" }
}

const content = fs.readFileSync(input)
const occt = await occtimportjs()
const result = occt.ReadStepFile(new Uint8Array(content), null)

if (!result.success) {
  console.error("STEP import failed")
  process.exit(1)
}

const box = getBounds(result.meshes)
const center = box.getCenter(new THREE.Vector3())
const size = box.getSize(new THREE.Vector3())
const maxDim = Math.max(size.x, size.y, size.z)
console.log("bounds:", size.x, size.y, size.z, "scale:", maxDim)

const group = new THREE.Group()
group.name = "PCB"
const counts = {}

for (const source of result.meshes) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(source.attributes.position.array, 3)
  )
  if (source.attributes.normal) {
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(source.attributes.normal.array, 3)
    )
  }
  if (source.index) {
    geometry.setIndex(
      new THREE.Uint32BufferAttribute(source.index.array, 1)
    )
  }
  if (!source.attributes.normal) {
    geometry.computeVertexNormals()
  }

  geometry.translate(-center.x, -center.y, -center.z)
  geometry.scale(1 / maxDim, 1 / maxDim, 1 / maxDim)
  geometry.computeBoundingBox()

  const { color, kind } = classify(source)
  counts[kind] = (counts[kind] || 0) + 1

  const mesh = new THREE.Mesh(geometry, getMaterial(color, kind))
  mesh.name = source.name || kind
  group.add(mesh)
}

group.updateMatrixWorld(true)

const exporter = new GLTFExporter()
exporter.parse(
  group,
  (buffer) => {
    const resultBuffer = Buffer.from(buffer)
    fs.mkdirSync(path.dirname(output), { recursive: true })
    fs.writeFileSync(output, resultBuffer)
    console.log("meshes:", result.meshes.length)
    console.log("kinds:", counts)
    console.log("materials:", materials.size)
    console.log("wrote:", output, resultBuffer.length, "bytes")
  },
  (error) => {
    console.error("export failed:", error)
    process.exit(1)
  },
  { binary: true }
)
