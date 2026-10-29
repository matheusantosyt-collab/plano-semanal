import { useEffect, useRef, useState } from 'react'
import { hasWebGL, startLoop } from './webgl'

const SIZE = 52

/** A small faceted crystal in the header that turns slowly and leans toward the cursor. three.js loads on demand. */
export function HeaderScene({ enabled }: { enabled: boolean }) {
  const [supported, setSupported] = useState(() => enabled && hasWebGL())
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    if (!enabled || !supported || !el) return
    let disposed = false
    let cleanup = (): void => {}

    import('three')
      .then((THREE) => {
        if (disposed) return
        const renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        renderer.setSize(SIZE, SIZE, false)

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10)
        camera.position.z = 4.2

        const geometry = new THREE.IcosahedronGeometry(1, 0)
        const material = new THREE.MeshPhysicalMaterial({
          color: 0x8f82f0,
          roughness: 0.18,
          metalness: 0.05,
          clearcoat: 1,
          clearcoatRoughness: 0.1,
          flatShading: true
        })
        const mesh = new THREE.Mesh(geometry, material)
        scene.add(mesh)

        scene.add(new THREE.AmbientLight(0xffffff, 0.9))
        const key = new THREE.DirectionalLight(0xffffff, 2.4)
        key.position.set(2, 3, 4)
        scene.add(key)
        const fill = new THREE.PointLight(0xffd2bd, 14, 12)
        fill.position.set(-3, -1, 2)
        scene.add(fill)

        const tilt = { x: 0, y: 0 }
        const onMove = (e: MouseEvent): void => {
          tilt.y = (e.clientX / window.innerWidth - 0.5) * 1.2
          tilt.x = (e.clientY / window.innerHeight - 0.5) * 0.8
        }
        window.addEventListener('mousemove', onMove)

        let spin = 0
        const stop = startLoop(() => {
          spin += 0.012
          mesh.rotation.y += (spin + tilt.y - mesh.rotation.y) * 0.1
          mesh.rotation.x += (tilt.x - mesh.rotation.x) * 0.1
          renderer.render(scene, camera)
        })

        cleanup = () => {
          stop()
          window.removeEventListener('mousemove', onMove)
          geometry.dispose()
          material.dispose()
          renderer.dispose()
        }
      })
      .catch(() => setSupported(false))

    return () => {
      disposed = true
      cleanup()
    }
  }, [enabled, supported])

  if (!enabled || !supported) return null
  return <canvas ref={canvas} className="header-scene" width={SIZE} height={SIZE} aria-hidden="true" />
}
