import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * The start page's 3D scene: agents on a round stage, with the work they finish
 * floating past behind them as sheets of paper. Everything is built from simple
 * shapes and drawn textures here; no model files are loaded.
 */

const GOLD = 0xffb938
const FLIGHT_MS = 900
const ROBOTS = [
  { shell: 0x2f6bff, light: 0x9fe8ff },
  { shell: 0xf0525b, light: 0xffc9b8 },
  { shell: 0x17c3a5, light: 0xfff0b0 },
  { shell: 0xffb020, light: 0x3b1d00 },
  { shell: 0x9b5de5, light: 0xffd24a },
  { shell: 0xf25ca2, light: 0xfff0b0 },
  { shell: 0x84c52c, light: 0x0d3b2e },
]

export interface WorkScene {
  /** Resolves when the first complete picture is on screen. */
  ready: Promise<void>
  /** Flies into the core; resolves when the view is filled with light. */
  enter: () => Promise<void>
  dispose: () => void
}

interface Robot {
  root: THREE.Group
  head: THREE.Group
  arm: THREE.Group
  eyes: THREE.Object3D[]
  angle: number
  phase: number
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

const PAPER_W = 512
const PAPER_H = 352
type Sheet = { title: string; color: string; draw: (c: CanvasRenderingContext2D, color: string) => void }

const bar = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = h / 2) => {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
const INK = '#34103F'
const GREY = '#E9DDE6'

/** Kinds of finished work. Shapes only: a sheet never shows a number or a name that is not real. */
const SHEETS: Sheet[] = [
  { title: 'Invoice checked', color: '#17A67A', draw: (c, k) => [0, 1, 2].forEach((i) => {
    bar(c, 40, 138 + i * 58, 250 - i * 34, 20, GREY)
    c.strokeStyle = k; c.lineWidth = 11; c.lineCap = 'round'; c.lineJoin = 'round'
    c.beginPath(); c.moveTo(412, 148 + i * 58); c.lineTo(426, 162 + i * 58); c.lineTo(454, 132 + i * 58); c.stroke()
  }) },
  { title: 'Prices worked out', color: '#2F6BFF', draw: (c, k) => [70, 118, 92, 156, 180].forEach((h, i) => bar(c, 48 + i * 86, 312 - h, 58, h, i === 4 ? k : '#CFDcFF', 12)) },
  { title: 'Customer answered', color: '#F0525B', draw: (c, k) => {
    bar(c, 40, 128, 290, 74, GREY, 30); bar(c, 182, 226, 290, 74, k, 30)
    bar(c, 214, 253, 200, 18, '#ffffff')
    bar(c, 72, 156, 180, 18, '#ffffff')
  } },
  { title: 'Week planned', color: '#9B5DE5', draw: (c, k) => { for (let i = 0; i < 12; i++) bar(c, 44 + (i % 6) * 73, 136 + Math.floor(i / 6) * 84, 58, 66, [1, 4, 8].includes(i) ? k : GREY, 14) } },
  { title: 'Post written', color: '#F25CA2', draw: (c, k) => {
    bar(c, 40, 132, 176, 176, k, 24)
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 208, 34, 0, 7); c.fill()
    ;[210, 176, 210, 120].forEach((w, i) => bar(c, 246, 142 + i * 44, w, 20, GREY))
  } },
  { title: 'Bill split', color: '#F08A00', draw: (c, k) => [0, 1, 2, 3].forEach((i) => {
    c.fillStyle = i < 2 ? k : '#FFD9A3'; c.beginPath(); c.arc(92 + i * 110, 188, 42, 0, 7); c.fill()
    bar(c, 60 + i * 110, 256, 64, 22, GREY)
  }) },
]

function sheetTexture({ title, color, draw }: Sheet): THREE.CanvasTexture {
  const el = document.createElement('canvas')
  el.width = PAPER_W
  el.height = PAPER_H
  const c = el.getContext('2d')!
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, PAPER_W, PAPER_H)
  bar(c, 40, 44, 34, 34, color, 11)
  c.fillStyle = INK
  c.font = '700 34px "Hanken Grotesk Variable", sans-serif'
  c.textBaseline = 'middle'
  c.fillText(title, 92, 63)
  draw(c, color)
  const map = new THREE.CanvasTexture(el)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 2
  return map
}

/** Throws when the browser cannot create a WebGL context; the page then shows a still picture. */
export function createWorkScene(host: HTMLElement): WorkScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  // Sharpness drops a step at a time on computers that cannot keep up (see the loop).
  let pixelRatio = Math.min(window.devicePixelRatio, 1.25)
  renderer.setPixelRatio(pixelRatio)
  // Asking the graphics card for compile errors makes the whole page wait for the answer.
  renderer.debug.checkShaderErrors = false
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.domElement.setAttribute('aria-hidden', 'true')
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.55
  pmrem.dispose()

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
  const sun = new THREE.DirectionalLight(0xffd3a0, 2.6)
  sun.position.set(-6, 5, -7)
  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  key.position.set(4, 8, 9)
  const coreLight = new THREE.PointLight(GOLD, 26, 12, 1.7)
  coreLight.position.set(0, 1.5, 0)
  scene.add(sun, key, coreLight)

  const owned: { dispose: () => void }[] = [envRT, renderer]
  const own = <T extends { dispose: () => void }>(x: T): T => {
    owned.push(x)
    return x
  }
  // One kind of lit material for everything, so the graphics card prepares one program, not five.
  const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    own(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }))

  const stone = std(0xff9a4d, 0.55)
  const iron = std(0x1b2030, 0.32, 0.6)
  const gold = std(GOLD, 0.24, 1)
  const visor = std(0x05060a, 0.06, 0.2)

  // --- the stage: three round steps with a gold inlay
  const world = new THREE.Group()
  scene.add(world)
  ;[
    [6.9, 0.3, -0.75],
    [6.1, 0.3, -0.45],
    [5.3, 0.3, -0.15],
  ].forEach(([r, h, y]) => {
    const step = new THREE.Mesh(own(new THREE.CylinderGeometry(r, r + 0.08, h, 72)), stone)
    step.position.y = y
    world.add(step)
  })
  const floor = new THREE.Mesh(own(new THREE.CylinderGeometry(4.6, 4.6, 0.04, 72)), std(0x4a1658, 0.22, 0.1))
  floor.position.y = 0.015
  world.add(floor)
  for (const [r, t] of [[4.6, 0.045], [2.3, 0.03], [1.15, 0.04]]) {
    const ring = new THREE.Mesh(own(new THREE.TorusGeometry(r, t, 6, 80)), gold)
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.04
    world.add(ring)
  }

  // --- finished work, floating past behind the agents
  const paper = own(new RoundedBoxGeometry(1.62, 1.12, 0.05, 2, 0.024))
  const face = own(new THREE.PlaneGeometry(1.54, 1.06))
  const back = std(0xffffff, 0.6)
  const prints = SHEETS.map((s) => own(new THREE.MeshBasicMaterial({ map: own(sheetTexture(s)) })))
  const sheets = Array.from({ length: SHEETS.length * 2 }, (_, i) => {
    const sheet = new THREE.Group()
    const front = new THREE.Mesh(face, prints[i % prints.length])
    front.position.z = 0.027
    sheet.add(new THREE.Mesh(paper, back), front)
    world.add(sheet)
    return { sheet, at: i / (SHEETS.length * 2), phase: i * 2.1 }
  })

  // --- the core
  const core = new THREE.Group()
  core.position.y = 1.55
  const gem = new THREE.Mesh(
    // Its faces are separate already, so it looks cut without a flat-shading program.
    own(new THREE.IcosahedronGeometry(0.52, 0)),
    std(0xffa51f, 0.12, 0.1, { emissive: 0xff8a00, emissiveIntensity: 1.5 })
  )
  const hoops = [0.86, 1.02].map((r, i) => {
    const m = new THREE.Mesh(own(new THREE.TorusGeometry(r, 0.022, 6, 64)), gold)
    m.rotation.set(1.1 + i, 0.4 * i, 0)
    core.add(m)
    return m
  })
  const glow = own(glowTexture())
  const halo = new THREE.Sprite(
    own(new THREE.SpriteMaterial({ map: glow, color: 0xffa632, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))
  )
  halo.scale.setScalar(4.2)
  core.add(gem, halo)
  world.add(core)

  // --- the agents
  const g = {
    body: own(new THREE.SphereGeometry(0.36, 24, 18)),
    neck: own(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 16)),
    head: own(new RoundedBoxGeometry(0.86, 0.66, 0.62, 5, 0.24)),
    ball: own(new THREE.SphereGeometry(0.66, 28, 20)),
    face: own(new RoundedBoxGeometry(0.66, 0.44, 0.16, 4, 0.14)),
    eye: own(new THREE.CapsuleGeometry(0.052, 0.09, 4, 10)),
    ear: own(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 24)),
    stick: own(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8)),
    tip: own(new THREE.SphereGeometry(0.065, 16, 12)),
    arm: own(new THREE.CapsuleGeometry(0.085, 0.3, 4, 12)),
    hover: own(new THREE.TorusGeometry(0.2, 0.026, 6, 28)),
    badge: own(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 20)),
  }
  const robots: Robot[] = ROBOTS.map(({ shell, light }, i) => {
    const mat = std(shell, 0.2)
    const lit = own(new THREE.MeshBasicMaterial({ color: light === 0x3b1d00 || light === 0x0d3b2e ? 0x8cf7de : light }))
    const root = new THREE.Group()
    const body = new THREE.Mesh(g.body, mat)
    body.scale.set(1, 1.2, 1)
    body.position.y = 0.62
    const badge = new THREE.Mesh(g.badge, lit)
    badge.rotation.x = Math.PI / 2
    badge.position.set(0, 0.68, 0.345)
    const hover = new THREE.Mesh(g.hover, lit)
    hover.rotation.x = Math.PI / 2
    hover.position.y = 0.14
    const neck = new THREE.Mesh(g.neck, iron)
    neck.position.y = 1.06

    const head = new THREE.Group()
    head.position.y = 1.42
    const skull = new THREE.Mesh(i % 3 === 1 ? g.ball : g.head, mat)
    if (i % 3 === 1) skull.scale.set(0.66, 0.6, 0.48)
    const face = new THREE.Mesh(g.face, visor)
    face.position.set(0, -0.01, 0.27)
    const eyes = [-0.14, 0.14].map((x) => {
      const e = new THREE.Mesh(g.eye, lit)
      e.position.set(x, 0.01, 0.36)
      return e
    })
    const ears = [-1, 1].map((s) => {
      const e = new THREE.Mesh(g.ear, i % 2 ? gold : iron)
      e.rotation.z = Math.PI / 2
      e.position.x = s * 0.44
      return e
    })
    const stick = new THREE.Mesh(g.stick, iron)
    stick.position.y = 0.43
    const tip = new THREE.Mesh(g.tip, lit)
    tip.position.y = 0.58
    head.add(skull, face, ...eyes, ...ears, stick, tip)

    const arm = new THREE.Group()
    arm.position.set(0.36, 0.84, 0.02)
    const hand = new THREE.Mesh(g.arm, mat)
    hand.position.y = -0.22
    arm.add(hand)
    const rest = new THREE.Group()
    rest.position.set(-0.36, 0.84, 0.02)
    const other = new THREE.Mesh(g.arm, mat)
    other.position.y = -0.22
    rest.add(other)
    rest.rotation.z = -0.35
    root.add(body, badge, hover, neck, head, arm, rest)

    // Spread over the visible part of the circle, facing slightly out of it.
    const angle = -1.62 + (i / (ROBOTS.length - 1)) * 3.24
    root.position.set(Math.sin(angle) * 3.25, 0, Math.cos(angle) * 2.5 - 0.5)
    root.rotation.y = angle * 0.42
    root.scale.setScalar(1.02)
    world.add(root)
    return { root, head, arm, eyes, angle, phase: i * 1.7 }
  })

  // --- work travelling between the core and the agents
  const pulses = robots.map((r, i) => {
    const m = new THREE.Sprite(
      own(new THREE.SpriteMaterial({ map: glow, color: i % 2 ? 0x7dfbe0 : 0xffd27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    )
    m.scale.setScalar(0.42)
    world.add(m)
    const from = new THREE.Vector3(0, 1.55, 0)
    const to = r.root.position.clone().setY(1.3)
    const mid = from.clone().lerp(to, 0.5).setY(2.9)
    return { m, curve: new THREE.QuadraticBezierCurve3(from, mid, to), at: i / robots.length }
  })

  // --- warm dust
  const N = 120
  const dust = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const a = i * 2.39996
    const r = 1.5 + 7 * Math.sqrt((i + 0.5) / N)
    dust.set([Math.sin(a) * r, 0.3 + ((i * 7919) % 1000) / 170, Math.cos(a) * r - 1], i * 3)
  }
  const dustGeo = own(new THREE.BufferGeometry())
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3))
  const motes = new THREE.Points(
    dustGeo,
    own(new THREE.PointsMaterial({ map: glow, color: 0xffd9a0, size: 0.09, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }))
  )
  world.add(motes)

  // --- camera, pointer and loop
  const pointer = { x: 0, y: 0 }
  const eased = { x: 0, y: 0 }
  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  window.addEventListener('pointermove', onMove, { passive: true })

  let distance = 12
  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // On tall screens step back until the ring of agents fits the width.
    distance = Math.max(11.4, 11.4 * Math.min(2.1, 1.42 / camera.aspect))
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  const target = new THREE.Vector3()
  const rest = new THREE.Vector3()
  const inside = new THREE.Vector3(0, 1.55, 0.55)
  let leaving: { at: number; done: () => void } | null = null

  // The scene's own clock: a slow frame makes it pause for a moment, never jump.
  let t = 0
  let last = 0
  // Frames since the last sharpness check, and how long they took.
  let frames = 0
  let spent = 0

  const frame = (now: number) => {
    const ms = last ? now - last : 16
    last = now
    t += Math.min(ms, 40) / 1000
    if (ms < 250) {
      frames++
      spent += ms
    }
    if (frames === 45) {
      if (spent / frames > 22 && pixelRatio > 0.7 && !leaving) {
        pixelRatio = Math.max(0.7, pixelRatio * 0.8)
        renderer.setPixelRatio(pixelRatio)
      }
      frames = spent = 0
    }
    const arrive = 1 - Math.pow(1 - Math.min(t / 2.2, 1), 4)
    eased.x += (pointer.x - eased.x) * 0.05
    eased.y += (pointer.y - eased.y) * 0.05

    const yaw = eased.x * 0.24 + Math.sin(t * 0.22) * 0.05 + (1 - arrive) * -0.9
    const dist = distance + (1 - arrive) * 9
    rest.set(Math.sin(yaw) * dist, 3.1 - eased.y * 0.8 + (1 - arrive) * 4, Math.cos(yaw) * dist)
    target.set(0, 1.95, 0)
    camera.position.copy(rest)
    if (leaving) {
      leaving.at += Math.min(ms, 40)
      const k = Math.min(leaving.at / FLIGHT_MS, 1)
      const e = k * k * k
      camera.position.lerp(inside, e)
      target.lerp(core.position, Math.min(k * 2.2, 1))
      halo.scale.setScalar(4.2 + e * 10)
      if (k === 1) {
        leaving.done()
        leaving = null
        renderer.setAnimationLoop(null)
        return
      }
    }
    camera.lookAt(target)

    gem.rotation.set(t * 0.4, t * 0.65, 0)
    core.position.y = 1.55 + Math.sin(t * 1.3) * 0.07
    hoops.forEach((h, i) => (h.rotation.z = t * (i ? -0.7 : 0.55)))
    coreLight.intensity = 26 + Math.sin(t * 2.1) * 5
    motes.rotation.y = t * 0.025

    // Sheets drift along the back of the stage in two rows and shrink away at either end.
    for (const { sheet, at, phase } of sheets) {
      const u = (at + t * 0.012) % 1
      const a = (u - 0.5) * 3.5
      const high = Math.round(at * sheets.length) % 2 === 0
      const r = high ? 5.9 : 5.1
      sheet.position.set(Math.sin(a) * r * 1.12, (high ? 3.05 : 1.75) + Math.sin(t * 0.8 + phase) * 0.09, -Math.cos(a) * r * 0.62 - 0.6)
      sheet.rotation.set(Math.sin(t * 0.6 + phase) * 0.05, -a * 0.38, Math.sin(t * 0.5 + phase) * 0.045)
      sheet.scale.setScalar(Math.min(1, Math.min(u, 1 - u) * 12) * arrive + 0.0001)
    }
    for (const r of robots) {
      const s = t + r.phase
      r.root.position.y = 0.06 + Math.sin(s * 1.6) * 0.055
      // They look towards the pointer, like people noticing a visitor.
      r.head.rotation.y = eased.x * 0.55 - r.root.rotation.y * 0.5 + Math.sin(s * 0.7) * 0.08
      r.head.rotation.x = eased.y * 0.22
      const waving = Math.sin(s * 0.55) > 0.72
      const want = waving ? 2.5 + Math.sin(s * 9) * 0.22 : 0.35
      r.arm.rotation.z += (want - r.arm.rotation.z) * 0.09
      const blink = (s * 0.31) % 1 > 0.965 ? 0.12 : 1
      r.eyes.forEach((e) => (e.scale.y = blink))
    }
    for (const p of pulses) {
      const u = (t * 0.32 + p.at) % 2
      const k = u < 1 ? u : 2 - u
      p.curve.getPoint(k, p.m.position)
      p.m.material.opacity = Math.sin(k * Math.PI) * 0.95
    }
    renderer.render(scene, camera)
  }

  // Programs and textures are prepared first, in the background and in small
  // steps, so nothing else on the page stops while the scene gets ready.
  let disposed = false
  const nextFrame = () => new Promise((done) => requestAnimationFrame(done))
  const ready = (async () => {
    await renderer.compileAsync(scene, camera)
    for (const { map } of prints) {
      if (disposed) return
      if (map) renderer.initTexture(map)
      await nextFrame()
    }
    if (disposed) return
    renderer.setAnimationLoop(frame)
    await nextFrame()
    await nextFrame()
  })()

  return {
    ready,
    enter: () =>
      new Promise<void>((done) => {
        leaving = { at: 0, done }
      }),
    dispose: () => {
      disposed = true
      renderer.setAnimationLoop(null)
      observer.disconnect()
      window.removeEventListener('pointermove', onMove)
      renderer.domElement.remove()
      // Freeing the graphics memory takes a moment; it waits until the next page has settled.
      window.setTimeout(() => {
        owned.reverse().forEach((o) => o.dispose())
        renderer.forceContextLoss()
      }, 2500)
    },
  }
}
