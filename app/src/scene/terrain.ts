import * as THREE from 'three'
import { RIDGE_COLUMNS, RIDGE_HIGH, RIDGE_LOW, strengthNeeded, type Rhythm } from '../dsp/detect'
import { POWER_CAP, ROW_DATA, ROW_PLACE, ridgeHeight, terrainHeight } from './heights'
import { label, line, newScene, setLine, WIDTH, type View } from './stage'

const DEPTH = 18
const FRONT = 5
const VISIBLE_ROWS = 128
const ROWS_PER_SECOND = 9
const TRANSITION_SECONDS = 2.5
const AVERAGE_Z = FRONT + 1.2

const vertexShader = /* glsl */ `
  uniform sampler2D uTerrain;
  uniform sampler2D uRidge;
  uniform float uRows;
  uniform float uBins;
  uniform float uScroll;
  uniform float uMix;
  uniform float uPowerScale;
  attribute float aColumn;
  attribute float aRow;
  varying float vLevel;
  varying float vRow;
  varying float vFar;

  float power(int row) {
    float bin = clamp(aColumn * uBins - 0.5, 0.0, uBins - 1.0);
    int left = int(floor(bin));
    int right = min(left + 1, int(uBins) - 1);
    return mix(texelFetch(uTerrain, ivec2(left, row), 0).r, texelFetch(uTerrain, ivec2(right, row), 0).r, fract(bin));
  }

  void main() {
    int row = int(mod(${ROW_DATA}, uRows));
    float p = min(power(row), ${POWER_CAP.toFixed(1)});
    float ridge = texelFetch(uRidge, ivec2(int(aColumn * ${RIDGE_COLUMNS - 1}.0 + 0.5), 0), 0).r;
    float back = (${ROW_PLACE}) / ${VISIBLE_ROWS}.0;
    vec3 at = vec3(
      (aColumn - 0.5) * ${WIDTH}.0,
      mix((p - 1.0) * uPowerScale, ridge, uMix),
      mix(${FRONT}.0 - (1.0 - back) * ${DEPTH}.0, 0.0, uMix)
    );
    vLevel = mix(p * 0.5, ridge / 4.0, uMix);
    vRow = aRow;
    vFar = 1.0 - back;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform float uMix;
  varying float vLevel;
  varying float vRow;
  varying float vFar;

  void main() {
    float d = abs(fract(vRow + 0.5) - 0.5) / max(fwidth(vRow), 1e-4);
    float line = 1.0 - smoothstep(0.4, 1.5, d);
    float t = clamp(vLevel, 0.0, 1.0);
    vec3 colour = mix(vec3(0.01, 0.05, 0.22), vec3(0.03, 0.62, 0.85), smoothstep(0.25, 0.62, t));
    colour = mix(colour, vec3(0.85, 1.0, 1.0), smoothstep(0.68, 1.0, t));
    float fade = 1.0 - smoothstep(0.45, 1.0, vFar);
    gl_FragColor = vec4(colour * (0.16 + 0.95 * line) * fade, 1.0 - smoothstep(0.75, 1.0, uMix));
  }
`

function gridGeometry(): THREE.BufferGeometry {
  const points = RIDGE_COLUMNS * VISIBLE_ROWS
  const column = new Float32Array(points)
  const row = new Float32Array(points)
  for (let r = 0, i = 0; r < VISIBLE_ROWS; r++) {
    for (let c = 0; c < RIDGE_COLUMNS; c++, i++) {
      column[i] = c / (RIDGE_COLUMNS - 1)
      row[i] = r
    }
  }
  const index = new Uint32Array((RIDGE_COLUMNS - 1) * (VISIBLE_ROWS - 1) * 6)
  for (let r = 0, i = 0; r < VISIBLE_ROWS - 1; r++) {
    for (let c = 0; c < RIDGE_COLUMNS - 1; c++) {
      const a = r * RIDGE_COLUMNS + c
      const b = a + RIDGE_COLUMNS
      index.set([a, b, a + 1, b, b + 1, a + 1], i)
      i += 6
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3))
  geometry.setAttribute('aColumn', new THREE.BufferAttribute(column, 1))
  geometry.setAttribute('aRow', new THREE.BufferAttribute(row, 1))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  return geometry
}

function dataTexture(data: Float32Array, width: number): THREE.DataTexture {
  const height = data.length / width
  const texture = new THREE.DataTexture(data as Float32Array<ArrayBuffer>, width, height, THREE.RedFormat, THREE.FloatType)
  texture.needsUpdate = true
  return texture
}

/** Where a folded frequency sits across the reveal. */
function ridgeX(f: number): number {
  return ((f - RIDGE_LOW) / (RIDGE_HIGH - RIDGE_LOW) - 0.5) * WIDTH
}

/** What the scene draws. Rows of `average.length` powers relative to the mean, and the detector's result. */
export interface Terrain {
  n: number
  terrain: Float32Array
  average: Float32Array
  rhythm: Rhythm
}

export interface TerrainOptions {
  /** The average is drawn with its departures from the mean enlarged this many times. */
  averageGain: number
  /** Axis numbers and where they go, in cycles per sample. */
  spectrumTicks: [string, number][]
  rhythmTicks: [string, number][]
}

export class TerrainScene implements View {
  readonly scene = newScene()
  glow = 0
  private readonly material: THREE.ShaderMaterial
  private readonly average = line(0xffb347, 2.5)
  private readonly ridge = line(0x8ff4ff, 2.5)
  private readonly threshold = line(0xffb347, 1.5)
  private readonly staticOnly = new THREE.Group()
  private readonly revealOnly = new THREE.Group()
  private readonly thresholdLabel = label('1% false-alarm level', -WIDTH / 2, 0, 0)
  private target = 0
  private mix = 0
  private onDone: (() => void) | null = null

  constructor(
    private readonly reducedMotion: boolean,
    private readonly options: TerrainOptions,
  ) {
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTerrain: { value: dataTexture(new Float32Array(1).fill(1), 1) },
        uRidge: { value: dataTexture(new Float32Array(RIDGE_COLUMNS), RIDGE_COLUMNS) },
        uRows: { value: 1 },
        uBins: { value: 1 },
        uScroll: { value: VISIBLE_ROWS },
        uMix: { value: 0 },
        uPowerScale: { value: terrainHeight(1) },
      },
    })
    const grid = new THREE.Mesh(gridGeometry(), this.material)
    grid.frustumCulled = false

    this.staticOnly.add(this.average)
    // One unit nearer than the line, so the tilted camera sees both at the same scale.
    for (const [text, f] of options.spectrumTicks) {
      this.staticOnly.add(label(text, f * WIDTH, -2.5, AVERAGE_Z + 1))
    }
    this.thresholdLabel.center.set(0, 0)
    this.revealOnly.add(this.ridge, this.threshold, this.thresholdLabel)
    for (const [text, f] of options.rhythmTicks) this.revealOnly.add(label(text, ridgeX(f), -0.7, 0))
    this.scene.add(grid, this.staticOnly, this.revealOnly)

    this.applyMix()
  }

  show(r: Terrain): void {
    const bins = r.average.length
    const u = this.material.uniforms
    u.uTerrain.value.dispose()
    u.uRidge.value.dispose()
    u.uTerrain.value = dataTexture(r.terrain, bins)
    u.uRidge.value = dataTexture(r.rhythm.ridge.map(ridgeHeight), RIDGE_COLUMNS)
    u.uRows.value = r.terrain.length / bins
    u.uBins.value = bins

    const average: number[] = []
    r.average.forEach((p, i) => {
      const y = this.options.averageGain * (terrainHeight(p) - terrainHeight(1))
      average.push(((i + 0.5) / bins - 0.5) * WIDTH, y, AVERAGE_Z)
    })
    setLine(this.average, average)

    const ridge: number[] = []
    r.rhythm.ridge.forEach((z, i) => ridge.push((i / (RIDGE_COLUMNS - 1) - 0.5) * WIDTH, ridgeHeight(z), 0))
    setLine(this.ridge, ridge)

    const y = ridgeHeight(strengthNeeded(r.n))
    setLine(this.threshold, [-WIDTH / 2, y, 0, WIDTH / 2, y, 0])
    this.thresholdLabel.position.y = y

    // A new run must not play out the end of the previous run's transition.
    this.mix = this.target
    this.applyMix()
    this.finishTransition()
  }

  setView(view: 'static' | 'reveal', onDone: () => void): void {
    this.target = view === 'reveal' ? 1 : 0
    this.onDone = onDone
    if (this.reducedMotion) this.mix = this.target
    this.applyMix()
    if (this.mix === this.target) this.finishTransition()
  }

  private finishTransition(): void {
    const done = this.onDone
    this.onDone = null
    done?.()
  }

  private applyMix(): void {
    const m = this.mix * this.mix * (3 - 2 * this.mix)
    this.material.uniforms.uMix.value = m
    this.setOpacity(this.staticOnly, Math.max(0, 1 - 3 * m))
    this.setOpacity(this.revealOnly, Math.max(0, 3 * m - 2))
    // The thick reveal line glows far more than the thin terrain lines.
    this.glow = THREE.MathUtils.lerp(0.4, 0.15, m)
  }

  private setOpacity(group: THREE.Group, opacity: number): void {
    group.visible = opacity > 0
    for (const o of group.children) {
      ;((o as THREE.Mesh | THREE.Sprite).material as THREE.Material).opacity = opacity
    }
  }

  update(seconds: number): void {
    if (!this.reducedMotion) this.material.uniforms.uScroll.value += ROWS_PER_SECOND * seconds
    if (this.mix === this.target) return
    const step = seconds / TRANSITION_SECONDS
    this.mix = this.target > this.mix ? Math.min(1, this.mix + step) : Math.max(0, this.mix - step)
    this.applyMix()
    if (this.mix === this.target) this.finishTransition()
  }

  frame(camera: THREE.PerspectiveCamera, distance: number): void {
    const m = this.material.uniforms.uMix.value
    const front = THREE.MathUtils.lerp(AVERAGE_Z, 0, m)
    camera.position.set(0, THREE.MathUtils.lerp(6.5, 2.2, m), front + distance)
    camera.lookAt(0, THREE.MathUtils.lerp(-0.6, 2.2, m), front - THREE.MathUtils.lerp(4, 0, m))
  }
}
