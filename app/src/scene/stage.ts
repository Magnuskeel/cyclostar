import * as THREE from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

/** Every view spans this many units, from -WIDTH/2 to WIDTH/2. */
export const WIDTH = 20
const LABEL_PIXELS = 22

/** One picture on the shared stage. */
export interface View {
  readonly scene: THREE.Scene
  /** Move things on by this much time. */
  update(seconds: number): void
  /** Place the camera; distance is how far back it must be to fit WIDTH. */
  frame(camera: THREE.PerspectiveCamera, distance: number): void
  /** Glow strength. */
  readonly glow: number
}

export function newScene(): THREE.Scene {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x02050d)
  return scene
}

export function line(colour: number, width: number): Line2 {
  const material = new LineMaterial({ color: colour, linewidth: width, transparent: true, depthTest: false })
  const l = new Line2(new LineGeometry(), material)
  l.frustumCulled = false
  l.renderOrder = 1
  return l
}

export function setLine(l: Line2, points: number[]): void {
  l.geometry.dispose()
  l.geometry = new LineGeometry()
  l.geometry.setPositions(points)
}

/** Text that keeps the same size on screen at any distance. */
export function label(text: string, x: number, y: number, z: number, colour = '#a9c9dc'): THREE.Sprite {
  const canvas = document.createElement('canvas')
  const font = '500 40px system-ui, sans-serif'
  const context = canvas.getContext('2d')!
  context.font = font
  canvas.width = Math.ceil(context.measureText(text).width) + 16
  canvas.height = 56
  context.font = font
  context.fillStyle = colour
  context.textBaseline = 'middle'
  context.fillText(text, 8, 28)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  sprite.userData.aspect = canvas.width / canvas.height
  sprite.position.set(x, y, z)
  sprite.renderOrder = 2
  return sprite
}

/** The renderer and camera, shared by all views. Shows one view at a time. */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer
  private readonly composer: EffectComposer
  private readonly renderPass: RenderPass
  private readonly bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.4, 0.4, 0.6)
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200)
  private view: View | null = null
  private last = 0
  private readonly at = new THREE.Vector3()

  /** Throws when WebGL is not available. */
  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.composer = new EffectComposer(this.renderer)
    this.renderPass = new RenderPass(newScene(), this.camera)
    this.composer.addPass(this.renderPass)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.resize()
    requestAnimationFrame(this.tick)
  }

  show(view: View): void {
    this.view = view
    this.renderPass.scene = view.scene
  }

  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth)
    const height = Math.max(1, this.canvas.clientHeight)
    this.renderer.setSize(width, height, false)
    this.composer.setPixelRatio(this.renderer.getPixelRatio())
    this.composer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private readonly tick = (now: number) => {
    // A hidden tab stops the clock; don't jump ahead when it comes back.
    const seconds = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    if (this.view) {
      this.view.update(seconds)
      // Step back on narrow screens so the full width stays in view.
      const halfWidth = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect
      const distance = Math.max(12.5, (WIDTH / 2 + 0.8) / halfWidth)
      this.view.frame(this.camera, distance)
      this.bloom.strength = this.view.glow
      this.camera.updateMatrixWorld()
      this.view.scene.traverseVisible((o) => {
        if (!(o instanceof THREE.Sprite)) return
        const depth = -this.at.setFromMatrixPosition(o.matrixWorld).applyMatrix4(this.camera.matrixWorldInverse).z
        const height = (LABEL_PIXELS * 2 * depth * halfWidth) / Math.max(1, this.canvas.clientWidth)
        o.scale.set(height * o.userData.aspect, height, 1)
      })
      this.composer.render()
    }
    requestAnimationFrame(this.tick)
  }
}
