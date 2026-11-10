import fs from "node:fs"
import path from "node:path"
import * as THREE from "three"
import { STLLoader } from "three/addons/loaders/STLLoader.js"
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js"
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js"

// GLTFExporter uses FileReader to assemble the binary GLB chunk.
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
const tolerance = Number(process.argv[4] ?? 0.1)

if (!input || !output) {
  console.error("usage: node scripts/stl-to-glb.mjs <input.stl> <output.glb> [weld-mm]")
  process.exit(1)
}

const raw = fs.readFileSync(input)
const arrayBuffer = raw.buffer.slice(
  raw.byteOffset,
  raw.byteOffset + raw.byteLength
)

const loader = new STLLoader()
let geometry = loader.parse(arrayBuffer)
console.log("raw triangles:", geometry.attributes.position.count / 3)

geometry = mergeVertices(geometry, tolerance)
console.log("welded vertices:", geometry.attributes.position.count)

geometry.computeBoundingBox()
const box = geometry.boundingBox
const center = box.getCenter(new THREE.Vector3())
const size = box.getSize(new THREE.Vector3())
const maxDim = Math.max(size.x, size.y, size.z)

geometry.translate(-center.x, -center.y, -center.z)
geometry.scale(1 / maxDim, 1 / maxDim, 1 / maxDim)
geometry.computeVertexNormals()
geometry.computeBoundingBox()

const material = new THREE.MeshStandardMaterial({
  color: 0x2f9e74,
  metalness: 0.35,
  roughness: 0.42,
})
const mesh = new THREE.Mesh(geometry, material)
mesh.name = "Plate"

const scene = new THREE.Scene()
scene.add(mesh)

const exporter = new GLTFExporter()
exporter.parse(
  scene,
  (result) => {
    const buffer = Buffer.from(result)
    fs.mkdirSync(path.dirname(output), { recursive: true })
    fs.writeFileSync(output, buffer)
    console.log("wrote:", output, buffer.length, "bytes")
  },
  (error) => {
    console.error("export failed:", error)
    process.exit(1)
  },
  { binary: true }
)
