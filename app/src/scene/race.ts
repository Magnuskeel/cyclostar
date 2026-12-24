import * as THREE from 'three'
import type { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { DETECTED } from '../dsp/detect'
import { LANES, START_SIZE, type Lane, type RacePoint } from '../race'
import { LANE_NAMES } from '../race-state'
import { scoreHeight } from './heights'
import { label, line, newScene, setLine, WIDTH, type View } from './stage'

const LANE_COLOURS: Record<Lane, number> = { plain: 0xd5e2ea, rhythm: 0x5fe3f7, squaring: 0xc58bff }
const LANE_Z: Record<Lane, number> = { plain: -4, rhythm: 0, squaring: 4 }
const LANE_DEPTH = 1.6
const FRONT = 6.2

/** Short sample counts for the axis: 16k, 1M. */
function short(samples: number): string {
  return samples >= 2 ** 20 ? `${samples / 2 ** 20}M` : `${samples / 1024}k`
}

/** Three tracks, one per detector. Each block is one computed score; the marked line is the 1% level. */
export class RaceScene implements View {
  readonly scene = newScene()
  readonly glow = 0.3
  private readonly blocks = new THREE.Group()
  private readonly axis = new THREE.Group()
  private readonly tops: Record<Lane, Line2>
  private size = 0

  constructor() {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x203050, 2.2), this.blocks, this.axis)
    const tops = {} as Record<Lane, Line2>
    for (const lane of LANES) {
      const z = LANE_Z[lane]
      const floor = line(LANE_COLOURS[lane], 1)
      setLine(floor, [-WIDTH / 2, 0, z, WIDTH / 2, 0, z])
      const limit = line(0xffb347, 1.5)
      setLine(limit, [-WIDTH / 2, scoreHeight(DETECTED), z, WIDTH / 2, scoreHeight(DETECTED), z])
      const name = label(LANE_NAMES[lane], -WIDTH / 2, 0, z + LANE_DEPTH / 2, `#${LANE_COLOURS[lane].toString(16)}`)
      name.center.set(0, 1.1)
      tops[lane] = line(LANE_COLOURS[lane], 3)
      tops[lane].visible = false
      this.scene.add(floor, limit, name, tops[lane])
    }
    this.tops = tops
  }

  /** Draw the scores so far of a race that ends at 2^size samples. */
  show(points: RacePoint[], size: number): void {
    if (size !== this.size) this.setAxis(size)
    this.empty(this.blocks)
    const step = WIDTH / (size - START_SIZE + 1)
    for (const lane of LANES) {
      const top: number[] = []
      points.forEach((p, i) => {
        const height = Math.max(0.02, scoreHeight(p[lane]))
        const x = -WIDTH / 2 + (i + 0.5) * step
        const found = p[lane] > DETECTED
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(step * 0.86, height, LANE_DEPTH),
          new THREE.MeshLambertMaterial({ color: LANE_COLOURS[lane], transparent: true, opacity: found ? 0.8 : 0.22 }),
        )
        block.position.set(x, height / 2, LANE_Z[lane])
        this.blocks.add(block)
        top.push(x, height, LANE_Z[lane])
      })
      this.tops[lane].visible = points.length > 1
      if (points.length > 1) setLine(this.tops[lane], top)
    }
  }

  update(): void {}

  frame(camera: THREE.PerspectiveCamera, distance: number): void {
    camera.position.set(0, 0.68 * distance, LANE_Z.squaring + 0.94 * distance)
    camera.lookAt(0, 0.4, 0.8)
    // On narrow screens text is large compared with the lanes: keep the axis clear of the lane names.
    this.axis.position.y = -0.055 * distance
  }

  private setAxis(size: number): void {
    this.size = size
    this.empty(this.axis)
    const step = WIDTH / (size - START_SIZE + 1)
    for (let s = size; s >= START_SIZE; s -= 2) {
      this.axis.add(label(short(2 ** s), -WIDTH / 2 + (s - START_SIZE + 0.5) * step, 0, FRONT))
    }
  }

  private empty(group: THREE.Group): void {
    for (const o of group.children) {
      const { geometry, material } = o as THREE.Mesh | THREE.Sprite
      // All sprites share one geometry, so only meshes own theirs.
      if (o instanceof THREE.Mesh) geometry.dispose()
      if (material instanceof THREE.SpriteMaterial) material.map?.dispose()
      ;(material as THREE.Material).dispose()
    }
    group.clear()
  }
}
