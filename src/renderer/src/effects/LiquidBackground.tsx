import { useEffect, useRef, useState } from 'react'
import { hasWebGL, startLoop } from './webgl'

const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'

// Soft peach and lilac blobs drifting over the warm paper tone, warped so they flow like liquid.
// The cursor drags a third, fainter blob. Colours match the "Névoa" tokens.
const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
float blob(vec2 uv, vec2 c, float r) { return smoothstep(r, 0.0, length(uv - c)); }
void main() {
  float aspect = uRes.x / uRes.y;
  vec2 uv = gl_FragCoord.xy / uRes;
  uv.x *= aspect;
  float t = uTime * 0.12;
  vec2 warp = vec2(sin(uv.y * 3.0 + t * 2.0), cos(uv.x * 3.0 - t * 1.6)) * 0.06;
  vec2 m = vec2(uMouse.x * aspect, uMouse.y);
  float f1 = blob(uv + warp, vec2(0.25 * aspect + 0.15 * sin(t * 1.3), 0.78 + 0.10 * cos(t)), 0.55);
  float f2 = blob(uv + warp, vec2(0.82 * aspect + 0.12 * cos(t * 0.9), 0.20 + 0.10 * sin(t * 1.1)), 0.60);
  float f3 = blob(uv + warp, m, 0.35) * 0.6;
  vec3 paper = vec3(0.980, 0.973, 0.961);
  vec3 peach = vec3(1.000, 0.824, 0.741);
  vec3 lilac = vec3(0.812, 0.776, 1.000);
  vec3 col = mix(paper, peach, f1 * 0.85);
  col = mix(col, lilac, f2 * 0.85);
  col = mix(col, mix(peach, lilac, 0.5), f3);
  gl_FragColor = vec4(col, 1.0);
}`

const RENDER_SCALE = 0.5

export function LiquidBackground({ enabled }: { enabled: boolean }) {
  const [supported, setSupported] = useState(() => enabled && hasWebGL())
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    if (!enabled || !supported || !el) return
    const gl = el.getContext('webgl')
    if (!gl) {
      setSupported(false)
      return
    }

    const compile = (type: number, src: string): WebGLShader => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setSupported(false)
      return
    }
    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const uRes = gl.getUniformLocation(program, 'uRes')
    const uTime = gl.getUniformLocation(program, 'uTime')
    const uMouse = gl.getUniformLocation(program, 'uMouse')

    const resize = (): void => {
      el.width = Math.max(2, Math.floor(el.clientWidth * RENDER_SCALE))
      el.height = Math.max(2, Math.floor(el.clientHeight * RENDER_SCALE))
      gl.viewport(0, 0, el.width, el.height)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)

    const target = { x: 0.5, y: 0.5 }
    const mouse = { x: 0.5, y: 0.5 }
    const onMove = (e: MouseEvent): void => {
      target.x = e.clientX / window.innerWidth
      target.y = 1 - e.clientY / window.innerHeight
    }
    window.addEventListener('mousemove', onMove)

    const stop = startLoop((t) => {
      mouse.x += (target.x - mouse.x) * 0.08
      mouse.y += (target.y - mouse.y) * 0.08
      gl.uniform2f(uRes, el.width, el.height)
      gl.uniform1f(uTime, t / 1000)
      gl.uniform2f(uMouse, mouse.x, mouse.y)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })

    return () => {
      stop()
      observer.disconnect()
      window.removeEventListener('mousemove', onMove)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [enabled, supported])

  if (!enabled || !supported) return null
  return <canvas ref={canvas} className="liquid-bg" aria-hidden="true" />
}
