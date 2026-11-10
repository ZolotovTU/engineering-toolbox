"use client"

import { useEffect, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js"

function PcbScene() {
  const group = useRef<THREE.Group>(null)
  const [scene, setScene] = useState<THREE.Group | null>(null)

  useEffect(() => {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    let cancelled = false

    loader.load(
      "/models/pcb.glb",
      (gltf) => {
        if (cancelled) return

        gltf.scene.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return
          const mesh = object
          mesh.material = new THREE.MeshStandardMaterial({
            color: 0x2f9e74,
            metalness: 0.35,
            roughness: 0.42,
            flatShading: true,
          })
          const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(mesh.geometry, 25),
            new THREE.LineBasicMaterial({
              color: 0x6ee7b7,
              transparent: true,
              opacity: 0.28,
            })
          )
          mesh.add(edges)
        })

        setScene(gltf.scene)
      },
      undefined,
      () => {
        // Keep the canvas empty; the static fallback is handled by the parent.
      }
    )

    return () => {
      cancelled = true
    }
  }, [])

  useFrame((_, delta) => {
    if (!group.current) return
    group.current.rotation.y += Math.min(delta, 0.05) * 0.18
  })

  if (!scene) return null

  return (
    <group ref={group} rotation={[-Math.PI / 2.6, 0.35, 0.15]}>
      <primitive object={scene} />
    </group>
  )
}

export function PcbModel() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(true)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const observer = new IntersectionObserver(
      ([entry]) => setActive(entry.isIntersecting),
      { rootMargin: "200px" }
    )
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  return (
    <div ref={containerRef} className="h-full w-full" aria-hidden>
      <Canvas
        frameloop={active ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ position: [1.1, 0.95, 1.5], fov: 35 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
        style={{ width: "100%", height: "100%" }}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[2, 3, 4]} intensity={2.4} />
        <directionalLight
          position={[-2, -1, -2]}
          color="#34d399"
          intensity={1.4}
        />
        <PcbScene />
      </Canvas>
    </div>
  )
}
