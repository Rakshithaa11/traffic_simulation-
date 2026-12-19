import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import './style.css'

/* ============ settings (lower the counts if it runs slowly) ============ */
const HALF = 150            // the market street starts at z = -150
const Z0 = 110              // z of the junction centre
const ZEND = Z0 + 70        // the street ends here, beyond the junction
const XEND = 170            // the cross road runs from -XEND to +XEND
const XL = 125              // cross-road traffic spawns this far from the junction
const ROAD_HW = 5           // half-width of the market street
const CROSS_HW = 7          // half-width of the cross road
const FACADE = 7.5          // shop fronts along the market street
const CROSS_FACADE = 9.5    // shop fronts along the cross road
const STOPD = 12.5          // stop-line distance from the junction centre
const ROAD_RES = 0.22       // road mesh detail (raise to 0.3 if start-up is slow)
const CARS_PER_LANE = 7
const BIKES_PER_LANE = 9
const CROSS_CARS = 12
const CROSS_BIKES = 8
const SOLO_PEDS = 90
const FAMILIES = 12, MOTHERS = 8, FRIENDS = 10, COUPLES = 8
const JUNCTION_PEDS = 36    // use the zebra crossings and wait for the signal
const JAY_PEDS = 30         // cross anywhere, any time
const GREEN = 12, YELLOW = 2, ALL_RED = 3
const ZMIN = -138, ZMAX = Z0 - 18

const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s) }
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o })
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const mkTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
let night = false
let T = 0

const glow = []
const glowMat = (tex, v, o = {}) => {
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.7, ...o })
  glow.push([m, v]); return m
}

const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac]
const SHIRT = [0xd33f49, 0x2a9d8f, 0xe9c46a, 0x264653, 0x7b2cbf, 0xf4a261, 0x4361ee, 0xeeeeee, 0xff6b9d, 0xff9f1c, 0x06d6a0, 0x1b998b]
const PANTS = [0x222b45, 0x3a3a3a, 0x5b4a3a, 0x1d3557]
const skinMats = SKIN.map((c) => std(c))
const shirtMats = SHIRT.map((c) => std(c))
const pantsMats = PANTS.map((c) => std(c))

const obstacles = []        // fixed things people walk around: lamp posts, stall tables, mannequins, signal poles

/* ============ renderer, scene, camera ============ */
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
document.body.appendChild(renderer.domElement)

const DAY_SKY = 0xc9cdd2
const scene = new THREE.Scene()
scene.background = new THREE.Color(DAY_SKY)
scene.fog = new THREE.Fog(DAY_SKY, 35, 190)

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 600)
camera.position.set(1.5, 3.2, -105)
const controls = new OrbitControls(camera, renderer.domElement)
controls.target.set(0, 3, -70)
controls.enableDamping = true
controls.enableZoom = false           // scroll walks along the street instead
controls.maxPolarAngle = Math.PI / 2 - 0.03
controls.update()

const hemi = new THREE.HemisphereLight(0xffffff, 0x6a6258, 1.3)
const sun = new THREE.DirectionalLight(0xfff4e0, 2.0)
const SUN_OFFSET = new THREE.Vector3(40, 80, 30)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 250 })
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias = -0.0005
scene.add(hemi, sun, sun.target)

const nightLights = []
const addNightLight = (x, z) => {
  const l = new THREE.PointLight(0xffd9a0, 0, 70, 2)
  l.position.set(x, 7, z); scene.add(l); nightLights.push(l)
}
for (let z = -120; z <= 60; z += 40) addNightLight(0, z)
for (const sx of [-1, 1]) for (const sz of [-1, 1]) addNightLight(sx * 9, Z0 + sz * 9)
addNightLight(0, Z0 + 45); addNightLight(-40, Z0); addNightLight(40, Z0)

/* ============ potholes: broken tarmac and muddy puddles on EVERY road ============ */
const holes = []
const CELL = 2
const holeGrid = new Map()
const gkey = (ix, iz) => (ix + 300) * 1000 + (iz + 300)
function addHole(x, z, r, d) {
  const h = { x, z, r, d }
  holes.push(h)
  for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
    for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
      const k = gkey(ix, iz)
      let a = holeGrid.get(k)
      if (!a) holeGrid.set(k, (a = []))
      a.push(h)
    }
}
function potholeDepth(x, z) {
  const a = holeGrid.get(gkey(Math.floor(x / CELL), Math.floor(z / CELL)))
  if (!a) return 0
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const h = a[i]
    const dx = x - h.x, dz = z - h.z
    const d2 = dx * dx + dz * dz, r2 = h.r * h.r
    if (d2 >= r2) continue
    const s = 1 - d2 / r2
    sum += h.d * s * s
  }
  return sum > 0.32 ? 0.32 : sum
}
// keep the zebra crossings and stop lines clear so the paint doesn't float over a hole
function blocked(x, z, R) {
  const dz = Math.abs(z - Z0), ax = Math.abs(x)
  if (dz > 6.5 - R && dz < 14 + R && ax < ROAD_HW + 1) return true
  if (ax > 6.5 && ax < 14 + R && dz < CROSS_HW + 1) return true
  return false
}
// irregular holes: a cluster of overlapping dips with different sizes
function scatter(n, x0, x1, z0, z1, Rmin, Rmax) {
  for (let i = 0; i < n; i++) {
    const R = Math.random() < 0.1 ? rand(1.6, 2.3) : rand(Rmin, Rmax)
    const cx = rand(x0, x1), cz = rand(z0, z1)
    if (blocked(cx, cz, R)) continue
    const k = 2 + Math.floor(Math.random() * 4)
    for (let j = 0; j < k; j++) {
      const a = rand(0, 6.283), o = j === 0 ? 0 : R * rand(0.35, 0.95)
      const r = R * rand(0.4, 0.8) * (j === 0 ? 1.2 : 1)
      const x = clamp(cx + Math.cos(a) * o * 1.3, x0 - 0.3, x1 + 0.3)
      const z = clamp(cz + Math.sin(a) * o * 0.8, z0 - 0.3, z1 + 0.3)
      addHole(x, z, r, Math.min(0.3, 0.07 + r * rand(0.06, 0.12)))
    }
  }
}
scatter(100, -4.0, 4.0, -HALF + 10, Z0 - 24, 0.45, 1.1)      // the market street
scatter(16, -4.0, 4.0, Z0 - 24, Z0 - 8, 0.45, 1.0)           // the approach to the junction
scatter(14, -3.8, 3.8, Z0 - 5.5, Z0 + 5.5, 0.5, 1.2)         // inside the junction
scatter(75, 6, 120, Z0 - 5.2, Z0 + 5.2, 0.45, 1.1)           // cross road, east
scatter(75, -120, -6, Z0 - 5.2, Z0 + 5.2, 0.45, 1.1)         // cross road, west
scatter(20, -4.0, 4.0, Z0 + 8, ZEND - 4, 0.45, 1.0)          // beyond the junction

/* ============ ground and road surfaces ============ */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std(0x7d7566, { roughness: 1 }))
ground.rotation.x = -Math.PI / 2
ground.receiveShadow = true
scene.add(ground)

for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const z0 = sz < 0 ? -HALF : Z0 + CROSS_HW
  const z1 = sz < 0 ? Z0 - CROSS_HW : ZEND
  const fp = new THREE.Mesh(new THREE.BoxGeometry(XEND - ROAD_HW, 0.15, z1 - z0), std(0x9b958a, { roughness: 0.95 }))
  fp.position.set(sx * (ROAD_HW + (XEND - ROAD_HW) / 2), 0.075, (z0 + z1) / 2)
  fp.receiveShadow = true
  scene.add(fp)
}

function makeRoadTexture({ marked, repeat }) {
  const c = mkCanvas(512, 512), g = c.getContext('2d')
  g.fillStyle = '#4a4a4d'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 26000; i++) {                           // gritty, gravelly tarmac
    const s = rand(1, 3)
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.14})`
    g.fillRect(Math.random() * 512, Math.random() * 512, s, s)
  }
  for (let i = 0; i < 40; i++) {                              // lighter worn patches and gravel
    g.fillStyle = `rgba(150,145,135,${rand(0.05, 0.12)})`
    g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, rand(15, 60), rand(10, 40), Math.random() * 3, 0, 6.3); g.fill()
  }
  for (let i = 0; i < 40; i++) {                              // mud and oil stains
    g.fillStyle = `rgba(70,50,30,${rand(0.06, 0.16)})`
    g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, rand(10, 45), rand(8, 28), Math.random() * 3, 0, 6.3); g.fill()
  }
  if (marked) {
    g.fillStyle = 'rgba(232,185,35,0.8)'; g.fillRect(247, 0, 4, 512); g.fillRect(261, 0, 4, 512)
    g.fillStyle = 'rgba(216,216,216,0.7)'; g.fillRect(10, 0, 4, 512); g.fillRect(498, 0, 4, 512)
    for (const x of [128, 384]) g.fillRect(x - 2, 0, 5, 200)
    for (let i = 0; i < 700; i++) {                           // paint worn away
      g.fillStyle = `rgba(74,74,77,${rand(0.4, 0.9)})`
      g.fillRect(Math.random() * 512, Math.random() * 512, rand(2, 8), rand(2, 14))
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1, repeat)
  t.anisotropy = renderer.capabilities.getMaxAnisotropy()
  return t
}

// every road piece is a fine mesh whose vertices are pushed down inside the potholes and darkened there
function buildRoad({ cx, cz, w, l, alongX = false, marked = false }) {
  const geo = new THREE.PlaneGeometry(w, l, Math.max(1, Math.round(w / ROAD_RES)), Math.max(1, Math.round(l / ROAD_RES)))
  geo.rotateX(-Math.PI / 2)
  if (alongX) geo.rotateY(Math.PI / 2)
  geo.translate(cx, 0, cz)
  const pos = geo.attributes.position
  const col = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const dep = potholeDepth(x, z)
    const n = hash(x * 3.1, z * 3.1)
    pos.setY(i, -dep + (n - 0.5) * 0.014)                      // rough surface
    const wet = 0.9 + 0.1 * Math.sin(x * 0.7 + Math.sin(z * 0.23) * 3)
    let k = (0.86 + 0.14 * n) * wet
    k *= 1 - 0.6 * Math.min(dep / 0.05, 1)
    col[i * 3] = k; col[i * 3 + 1] = k * 0.96; col[i * 3 + 2] = k * 0.9
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.computeVertexNormals()
  const mesh = new THREE.Mesh(geo, std(0xffffff, {
    map: makeRoadTexture({ marked, repeat: l / (marked ? 7 : 10) }), vertexColors: true, roughness: 0.65,
  }))
  mesh.position.y = 0.02
  mesh.receiveShadow = true
  scene.add(mesh)
}
buildRoad({ cx: 0, cz: (-HALF + Z0 - CROSS_HW) / 2, w: ROAD_HW * 2, l: (Z0 - CROSS_HW) + HALF })        // market street
buildRoad({ cx: 0, cz: (Z0 + CROSS_HW + ZEND) / 2, w: ROAD_HW * 2, l: ZEND - Z0 - CROSS_HW })           // beyond the junction
buildRoad({ cx: 0, cz: Z0, w: ROAD_HW * 2, l: CROSS_HW * 2 })                                           // the junction box
buildRoad({ cx: -(XEND + ROAD_HW) / 2, cz: Z0, w: CROSS_HW * 2, l: XEND - ROAD_HW, alongX: true, marked: true })   // cross road, west
buildRoad({ cx: (XEND + ROAD_HW) / 2, cz: Z0, w: CROSS_HW * 2, l: XEND - ROAD_HW, alongX: true, marked: true })    // cross road, east

// muddy brown rain water standing in the holes
const waterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.93 })
const puddles = holes.filter((h) => h.r > 0.3 && Math.random() < 0.8)
const water = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), waterMat, puddles.length)
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  puddles.forEach((h, i) => {
    e.set(0, rand(0, 6.28), 0); q.setFromEuler(e)
    const f = 0.58
    s.set(h.r * f * rand(0.9, 1.1), 1, h.r * f * rand(0.9, 1.1))
    v.set(h.x, 0.02 - h.d * 0.379 - 0.004, h.z)
    m.compose(v, q, s)
    water.setMatrixAt(i, m)
    water.setColorAt(i, c.setHex(pick([0x8a6841, 0x7d5c38, 0x9a7a52, 0x76563a, 0x6e6a62])))
  })
  water.instanceMatrix.needsUpdate = true
  water.instanceColor.needsUpdate = true
}
scene.add(water)

// chunks of broken asphalt around the rims
const inRoad = (x, z) => Math.abs(x) < 4.9 || Math.abs(z - Z0) < 6.9
const chunkList = []
for (const h of holes) {
  const n = Math.round(h.r * 10) + 2
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.283), d = h.r * rand(0.85, 1.12)
    const x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d
    if (inRoad(x, z)) chunkList.push([x, z])
  }
}
const chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), std(0xffffff, { roughness: 1 }), chunkList.length)
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  chunkList.forEach(([x, z], i) => {
    e.set(rand(0, 3), rand(0, 6), rand(0, 3)); q.setFromEuler(e)
    s.set(rand(0.05, 0.13), rand(0.03, 0.07), rand(0.05, 0.13))
    v.set(x, 0.03, z)
    m.compose(v, q, s)
    chunks.setMatrixAt(i, m)
    chunks.setColorAt(i, c.setHex(pick([0x242426, 0x2e2e30, 0x3a3a3c, 0x48484a, 0x58585a])))
  })
  chunks.instanceMatrix.needsUpdate = true
  chunks.instanceColor.needsUpdate = true
}
scene.add(chunks)

// zebra crossings and stop lines
const stripeMat = std(0xf4f4f4, { roughness: 0.9 })
const stripeZ = new THREE.BoxGeometry(0.6, 0.02, 3)
const stripeX = new THREE.BoxGeometry(3, 0.02, 0.6)
for (const s of [-1, 1]) {
  for (let k = -4; k <= 4; k++) { const m = new THREE.Mesh(stripeZ, stripeMat); m.position.set(k * 1.15, 0.045, Z0 + s * 10); scene.add(m) }
  for (let k = -5; k <= 5; k++) { const m = new THREE.Mesh(stripeX, stripeMat); m.position.set(s * 10, 0.045, Z0 + k * 1.15); scene.add(m) }
}
const addBox = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), stripeMat); m.position.set(x, 0.045, z); scene.add(m) }
addBox(ROAD_HW * 2, 0.4, 0, Z0 - STOPD)
addBox(0.4, CROSS_HW, -STOPD, Z0 - CROSS_HW / 2)
addBox(0.4, CROSS_HW, STOPD, Z0 + CROSS_HW / 2)

const litterGeo = new THREE.BoxGeometry(1, 0.02, 1)
for (let i = 0; i < 90; i++) {
  const x = rand(-ROAD_HW, ROAD_HW), z = rand(-HALF + 5, Z0 - 20)
  if (potholeDepth(x, z) > 0.005) continue
  const m = new THREE.Mesh(litterGeo, std(pick([0xffffff, 0xf4a6c0, 0x6fa8dc, 0xe9e2c8, 0xd0d0d0, 0xa8e063])))
  m.scale.set(rand(0.2, 0.7), 1, rand(0.2, 0.6))
  m.position.set(x, 0.045, z); m.rotation.y = rand(0, 3)
  scene.add(m)
}

/* ============ textures: shop signs, vertical blades, banners, shop interiors ============ */
const SHOP_NAMES = ['SILK SAREES', 'FASHION', 'JEWELLERS', 'CREATIONS', 'TEXTILES', 'WATCHES', 'GARMENTS', 'BOOK HOUSE',
  'FANCY STORE', 'READYMADES', 'GOLD & SILVER', 'FOOTWEAR', 'MOBILES', 'SAREE CENTRE', 'STATIONERY', 'HANDLOOMS']
const SIGN_BG = ['#c1121f', '#1d4ed8', '#f59e0b', '#15803d', '#7c3aed', '#0e7490', '#be185d', '#ea580c', '#f5f5f5', '#6d1a1a']
const signMats = SHOP_NAMES.map((name) => {
  const c = mkCanvas(1024, 160), g = c.getContext('2d')
  const bg = pick(SIGN_BG)
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 160)
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 144)
  g.fillStyle = bg === '#f5f5f5' || bg === '#f59e0b' ? '#111' : '#fff'
  g.font = 'bold 96px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(name, 512, 86)
  return glowMat(mkTex(c), 0.9)
})
const BLADE_WORDS = ['JEWELS', 'SAREES', 'SILKS', 'BOOKS', 'MOBILE', 'FASHION', 'GOLD', 'CLOTHS']
const bladeMats = BLADE_WORDS.map((w) => {
  const c = mkCanvas(128, 512), g = c.getContext('2d')
  const bg = pick(SIGN_BG)
  g.fillStyle = bg; g.fillRect(0, 0, 128, 512)
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(5, 5, 118, 502)
  g.fillStyle = bg === '#f5f5f5' || bg === '#f59e0b' ? '#111' : '#fff'
  g.font = 'bold 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  const step = 480 / w.length
  for (let i = 0; i < w.length; i++) g.fillText(w[i], 64, 26 + step * (i + 0.5))
  return glowMat(mkTex(c), 0.9, { side: THREE.DoubleSide })
})
const bannerMats = Array.from({ length: 6 }, () => {
  const c = mkCanvas(512, 192), g = c.getContext('2d')
  g.fillStyle = pick(['#ffd60a', '#ef476f', '#118ab2', '#06d6a0', '#f77f00', '#8338ec']); g.fillRect(0, 0, 512, 192)
  g.fillStyle = '#fff'; g.fillRect(20, 20, 150, 152)
  for (let i = 0; i < 4; i++) { g.fillStyle = pick(['#d33f49', '#2a9d8f', '#264653', '#e9c46a']); g.fillRect(35 + (i % 2) * 65, 35 + Math.floor(i / 2) * 65, 55, 55) }
  g.fillStyle = '#111'; g.font = 'bold 70px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'
  g.fillText(pick(['SALE', 'NEW', 'OFFER', '50% OFF', 'SILKS']), 195, 96)
  return glowMat(mkTex(c), 0.6)
})
const shutterMats = Array.from({ length: 8 }, () => {
  const c = mkCanvas(256, 128), g = c.getContext('2d')
  g.fillStyle = pick(['#2a2420', '#3b3228', '#27303a']); g.fillRect(0, 0, 256, 128)
  for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) {
    g.fillStyle = pick(['#d33f49', '#f4a261', '#e9c46a', '#2a9d8f', '#4361ee', '#ff6b9d', '#eeeeee', '#7b2cbf'])
    g.fillRect(k * 18 + 2, r * 30 + 8, 14, 22)
  }
  return glowMat(mkTex(c), 0.8, { roughness: 0.9 })
})
const garmentMat = (() => {
  const c = mkCanvas(128, 128), g = c.getContext('2d')
  for (let i = 0; i < 9; i++) {
    g.fillStyle = pick(['#d33f49', '#2a9d8f', '#e9c46a', '#4361ee', '#ff6b9d', '#7b2cbf', '#f4a261', '#06d6a0'])
    g.fillRect(i * 14 + 1, 0, 12, rand(70, 125))
  }
  return new THREE.MeshStandardMaterial({ map: mkTex(c), side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.9 })
})()

/* ============ buildings and shop rows ============ */
const roofMat = std(0x6a665e)
const tankGeo = new THREE.CylinderGeometry(0.9, 0.9, 1.4, 12)
const tankMat = std(0x15181c)

function makeWindowSet() {
  const c = mkCanvas(256, 256), e = mkCanvas(256, 256)
  const g = c.getContext('2d'), ge = e.getContext('2d')
  g.fillStyle = pick(['#9a5a48', '#a8634e', '#c9a27e', '#d98e73', '#9fb7a0', '#e0c36a', '#cfcfc4', '#a9a392', '#b9b2a2'])
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`
    g.fillRect(Math.random() * 256, Math.random() * 256, rand(1, 4), rand(10, 60))
  }
  ge.fillStyle = '#000'; ge.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = '#2a3b4f'; g.fillRect(x * 64 + 10, y * 64 + 12, 44, 40)
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x * 64 + 8, y * 64 + 54, 48, 5)
    if (Math.random() < 0.45) { ge.fillStyle = '#ffd98a'; ge.fillRect(x * 64 + 10, y * 64 + 12, 44, 40) }
  }
  const tex = (cv) => { const t = mkTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t }
  return { map: tex(c), emi: tex(e) }
}
const windowSets = Array.from({ length: 8 }, makeWindowSet)
const faceCache = {}
function faceMat(si, h, reps) {
  const key = `${si}_${h}_${reps}`
  if (faceCache[key]) return faceCache[key]
  const map = windowSets[si].map.clone(), emi = windowSets[si].emi.clone()
  for (const t of [map, emi]) { t.repeat.set(reps, h / 14); t.needsUpdate = true }
  const m = std(0xffffff, { map, emissiveMap: emi, emissive: 0xffffff, emissiveIntensity: 0 })
  glow.push([m, 1])
  return (faceCache[key] = m)
}
function makeBuilding(cx, cz, sx, sz, h, shadow) {
  const si = Math.floor(Math.random() * windowSets.length)
  const mx = faceMat(si, h, Math.max(1, Math.round(sz / 12)))
  const mz = faceMat(si, h, Math.max(1, Math.round(sx / 12)))
  const b = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), [mx, mx, roofMat, roofMat, mz, mz])
  b.position.set(cx, 0.15 + h / 2, cz)
  b.castShadow = shadow; b.receiveShadow = true
  scene.add(b)
  if (Math.random() < 0.5) {
    const tank = new THREE.Mesh(tankGeo, tankMat)
    tank.position.set(cx + rand(-sx / 4, sx / 4), 0.15 + h + 0.7, cz + rand(-sz / 4, sz / 4))
    scene.add(tank)
  }
}

const acGeo = new THREE.BoxGeometry(0.7, 0.5, 0.6), acMat = std(0xb8b8b8)
const tarpGeo = new THREE.BoxGeometry(2.2, 0.05, 3), tarpMat = std(0x1d6fd1, { roughness: 0.6 })

// a continuous row of shops. axis 'z': along the market street; axis 'x': along the cross road
function shopRow(axis, side, a0, a1) {
  const FX = axis === 'z' ? FACADE : CROSS_FACADE
  const nx = axis === 'z' ? -side : 0
  const nz = axis === 'z' ? 0 : -side
  const rotY = Math.atan2(nx, nz)
  const P = (u, v) => (axis === 'z' ? [v, u] : [u, Z0 + v])
  let a = a0
  while (a < a1 - 6) {
    const w = Math.round(rand(6, 12))
    const c = a + w / 2
    a += w + rand(0, 0.3)
    const h = pick([11, 14.5, 14.5, 18, 22])
    const [bx, bz] = P(c, side * (FX + 6))
    makeBuilding(bx, bz, axis === 'z' ? 12 : w, axis === 'z' ? w : 12, h, true)

    const [x0, z0] = P(c, side * FX)
    const shutter = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, 3.2), pick(shutterMats))
    shutter.position.set(x0 + nx * 0.04, 0.15 + 1.6, z0 + nz * 0.04); shutter.rotation.y = rotY
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, 1.6), pick(signMats))
    sign.position.set(x0 + nx * 0.07, 0.15 + 4.0, z0 + nz * 0.07); sign.rotation.y = rotY
    scene.add(shutter, sign)
    if (h >= 14 && Math.random() < 0.6) {
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, 2.4), pick(bannerMats))
      ban.position.set(x0 + nx * 0.05, 0.15 + rand(6.8, 9), z0 + nz * 0.05); ban.rotation.y = rotY
      scene.add(ban)
    }
    if (Math.random() < 0.7) {
      const sh = pick([-1, 1]) * (w / 2 - 0.6)
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.5), pick(bladeMats))
      blade.position.set(x0 + nx * 0.6 + (axis === 'x' ? sh : 0), 0.15 + rand(5.8, 7.2), z0 + nz * 0.6 + (axis === 'z' ? sh : 0))
      blade.rotation.y = axis === 'z' ? 0 : Math.PI / 2
      scene.add(blade)
    }
    if (Math.random() < 0.6) {
      const sh = rand(-w / 3, w / 3)
      const ac = new THREE.Mesh(acGeo, acMat)
      ac.position.set(x0 + nx * 0.35 + (axis === 'x' ? sh : 0), 0.15 + rand(7, h - 1.5), z0 + nz * 0.35 + (axis === 'z' ? sh : 0))
      scene.add(ac)
    }
    if (axis === 'z' && Math.random() < 0.12) {
      const tarp = new THREE.Mesh(tarpGeo, tarpMat)
      tarp.position.set(x0 + nx * 1.0, 3.7, z0); tarp.rotation.z = side * 0.25; scene.add(tarp)
    }
  }
}
for (const s of [-1, 1]) {
  shopRow('z', s, -HALF + 2, Z0 - 16)
  shopRow('z', s, Z0 + 16, ZEND - 2)
  shopRow('x', s, 22, XEND - 20)
  shopRow('x', s, -(XEND - 20), -22)
}
for (const sx of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    for (let m = 2; m <= 18; m++) if (Math.random() > 0.15) makeBuilding(sx * (26.5 + i * 14), Z0 - 14 * m, 12, 12, pick([18, 25, 32]), false)
    for (let m = 2; m <= 5; m++) if (Math.random() > 0.15) makeBuilding(sx * (26.5 + i * 14), Z0 + 14 * m, 12, 12, pick([18, 25, 32]), false)
  }
  for (let k = 0; k < 5; k++) for (const t of [-1, 1])
    makeBuilding(sx * (82 + k * 14), Z0 + t * 27.5, 12, 12, pick([18, 25, 32]), false)
}

/* ============ tangled overhead wires ============ */
const wirePts = []
function wire(a, b, sag, segs) {
  for (let i = 0; i < segs; i++) for (const t of [i / segs, (i + 1) / segs]) {
    wirePts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * (1 - (2 * t - 1) ** 2), a.z + (b.z - a.z) * t))
  }
}
function streetWires(z0, z1) {
  for (let z = z0; z < z1; z += 4) for (let k = 0; k < 4; k++) {
    const y = pick([5.6, rand(7, 10.5), rand(7, 10.5)]), zz = z + rand(-1.5, 1.5)
    wire({ x: -(FACADE - 0.2), y, z: zz }, { x: FACADE - 0.2, y, z: zz }, 0.5, 10)
  }
  for (const x of [-6.6, -6, 6, 6.6]) for (const y of [7.4, 8.6, 9.8])
    for (let z = z0; z < z1 - 10; z += 10) wire({ x, y, z }, { x, y, z: z + 10 }, 0.35, 4)
}
streetWires(-HALF + 4, Z0 - 18)
streetWires(Z0 + 18, ZEND - 6)
for (const sx of [-1, 1]) for (let x = 24; x < XEND - 24; x += 6) for (let k = 0; k < 3; k++) {
  const y = rand(7, 10), xx = sx * (x + rand(-1, 1))
  wire({ x: xx, y, z: Z0 - (CROSS_FACADE - 0.2) }, { x: xx, y, z: Z0 + (CROSS_FACADE - 0.2) }, 0.5, 8)
}
scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wirePts), new THREE.LineBasicMaterial({ color: 0x111111 })))

/* ============ street lamps ============ */
const poleMat = std(0x3a3f45, { metalness: 0.5 })
const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 0 })
function addLamp(x, z, dx, dz) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 8), poleMat)
  pole.position.set(x, 3.15, z)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(dx ? 1.6 : 0.08, 0.08, dz ? 1.6 : 0.08), poleMat)
  arm.position.set(x + dx * 0.8, 6.1, z + dz * 0.8)
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), bulbMat)
  bulb.position.set(x + dx * 1.5, 6.03, z + dz * 1.5)
  pole.castShadow = true
  scene.add(pole, arm, bulb)
  obstacles.push({ x, z, r: 0.15 })
}
for (const s of [-1, 1]) {
  for (let z = -135; z <= Z0 - 25; z += 30) addLamp(s * 5.2, z + (s > 0 ? 8 : 0), -s, 0)
  for (let z = Z0 + 25; z <= ZEND - 8; z += 30) addLamp(s * 5.2, z, -s, 0)
  for (const t of [-1, 1]) for (let x = 26; x <= 140; x += 30) addLamp(t * (x + (s > 0 ? 8 : 0)), Z0 + s * 6.2, 0, -s)
}

/* ============ stalls: big umbrellas, clothes, mannequins, flowers ============ */
const rainbow = (() => {
  const c = mkCanvas(256, 16), g = c.getContext('2d')
  const cols = ['#e63946', '#f4a261', '#ffd60a', '#06d6a0', '#118ab2', '#8338ec', '#ff6b9d', '#ffffff']
  cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 32, 0, 32, 16) })
  return mkTex(c)
})()
const umbMats = [0xd6334a, 0xd6334a, 0x2a3fbf, 0x2a3fbf, 0xf2788f, 0x6b6fd6, 0xf2c200, 0xe8e8e8]
  .map((c) => std(c, { side: THREE.DoubleSide, roughness: 0.6 }))
umbMats.push(new THREE.MeshStandardMaterial({ map: rainbow, side: THREE.DoubleSide, roughness: 0.6 }))
const STALL_COLORS = [0xe63946, 0xf4a261, 0x2a9d8f, 0xffbe0b, 0x8338ec, 0x06d6a0, 0xff6b9d]
const FLOWER_COLORS = [0xff8c00, 0xffd60a, 0xe63946, 0xff6b9d, 0xffffff]
const tableMat = std(0x8a5a2b)
const heapGeo = new THREE.IcosahedronGeometry(0.28, 0)
const pastel = [0xe8c7d6, 0xc7d9e8, 0xe8e0c7, 0xc7e8d3].map((c) => std(c))

function addStall(u, v, s, axis) {
  const X = axis === 'z' ? v : u, Z = axis === 'z' ? u : Z0 + v
  const along = (a, b) => (axis === 'z' ? [a, b] : [b, a])
  const [tw, td] = along(1.1, 1.8)
  const table = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.9, td), tableMat); table.position.set(X, 0.6, Z)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), poleMat); pole.position.set(X, 1.35, Z)
  const top = new THREE.Mesh(new THREE.ConeGeometry(rand(1.5, 2.1), 0.5, 16, 1, true), pick(umbMats)); top.position.set(X, 2.8, Z)
  table.castShadow = top.castShadow = true
  scene.add(table, pole, top)
  const [o1x, o1z] = along(0, -0.5), [o2x, o2z] = along(0, 0.5)
  obstacles.push({ x: X + o1x, z: Z + o1z, r: 0.7 }, { x: X + o2x, z: Z + o2z, r: 0.7 })
  if (Math.random() < 0.3) {
    for (let i = 0; i < 9; i++) {
      const [fx, fz] = along(rand(-0.4, 0.4), rand(-0.75, 0.75))
      const f = new THREE.Mesh(heapGeo, std(pick(FLOWER_COLORS)))
      f.position.set(X + fx, 1.15 + rand(0, 0.15), Z + fz); scene.add(f)
    }
  } else {
    const [gw, gd] = along(0.9, 1.5)
    const goods = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.3, gd), std(pick(STALL_COLORS))); goods.position.set(X, 1.2, Z)
    scene.add(goods)
  }
  if (Math.random() < 0.5) {
    const [hx, hz] = along(s * 0.95, 0)
    const hang = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), garmentMat)
    hang.position.set(X + hx, 1.7, Z + hz); hang.rotation.y = axis === 'z' ? Math.PI / 2 : 0; scene.add(hang)
  }
  if (Math.random() < 0.2) {
    const [mx, mz] = along(s * 0.2, 1.35)
    const m = pick(pastel)
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.0, 10), m); body.position.set(X + mx, 1.25, Z + mz)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), m); head.position.set(X + mx, 1.9, Z + mz)
    scene.add(body, head)
    obstacles.push({ x: X + mx, z: Z + mz, r: 0.3 })
  }
}
for (const s of [-1, 1]) {
  for (let z = -HALF + 8; z < Z0 - 22; z += rand(4.5, 7)) addStall(z, s * (5.5 + (Math.random() < 0.5 ? 0 : 0.9)), s, 'z')
  for (let z = Z0 + 20; z < ZEND - 8; z += rand(10, 14)) addStall(z, s * 5.6, s, 'z')
  for (const t of [-1, 1]) for (let x = 24; x < 140; x += rand(9, 13)) addStall(t * x, s * 8.0, s, 'x')
}

/* ============ traffic signals ============ */
const phases = [
  { t: GREEN,   m: 'green',  c: 'red' },
  { t: YELLOW,  m: 'yellow', c: 'red' },
  { t: ALL_RED, m: 'red',    c: 'red' },
  { t: GREEN,   m: 'red',    c: 'green' },
  { t: YELLOW,  m: 'red',    c: 'yellow' },
  { t: ALL_RED, m: 'red',    c: 'red' },
]
const signal = { i: 0, t: 0, m: 'green', c: 'red' }
function updateSignal(dt) {
  signal.t += dt
  if (signal.t >= phases[signal.i].t) { signal.t -= phases[signal.i].t; signal.i = (signal.i + 1) % phases.length }
  signal.m = phases[signal.i].m
  signal.c = phases[signal.i].c
}
function redElapsed(axis) {
  let n = signal.t, i = signal.i
  for (;;) { i = (i + phases.length - 1) % phases.length; if (phases[i][axis] !== 'red') return n; n += phases[i].t }
}
function redRemaining(axis) {
  let n = phases[signal.i].t - signal.t, i = signal.i
  for (;;) { i = (i + 1) % phases.length; if (phases[i][axis] !== 'red') return n; n += phases[i].t }
}
const mkLamps = () => ({
  red:    new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2a1a, emissiveIntensity: 0 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb300, emissiveIntensity: 0 }),
  green:  new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x20ff60, emissiveIntensity: 0 }),
})
const lampMats = { m: mkLamps(), c: mkLamps() }
function updateLamps() {
  for (const ax of ['m', 'c'])
    for (const col of ['red', 'yellow', 'green'])
      lampMats[ax][col].emissiveIntensity = signal[ax] === col ? 4 : 0.03
}
const lampGeo = new THREE.SphereGeometry(0.19, 12, 10)
function addSignalHead(x, z, rotY, axis) {
  const g = new THREE.Group()
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.2, 8), poleMat); pole.position.y = 2.6
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.45), std(0x15181c)); head.position.y = 4.9
  g.add(pole, head)
  ;[['red', 5.35], ['yellow', 4.9], ['green', 4.45]].forEach(([c, y]) => {
    const l = new THREE.Mesh(lampGeo, lampMats[axis][c]); l.position.set(0, y, 0.24); g.add(l)
  })
  g.position.set(x, 0.15, z); g.rotation.y = rotY
  scene.add(g)
  obstacles.push({ x, z, r: 0.2 })
}
addSignalHead(ROAD_HW + 1.2, Z0 - STOPD - 1.3, Math.PI, 'm')
addSignalHead(-STOPD - 1.3, Z0 - CROSS_HW - 0.9, -Math.PI / 2, 'c')
addSignalHead(STOPD + 1.3, Z0 + CROSS_HW + 0.9, Math.PI / 2, 'c')

/* ============ vehicles ============ */
const glassMat = std(0x1c2a38, { metalness: 0.6, roughness: 0.2 })
const darkMat = std(0x1a1a1a)
const wheelMat = std(0x111111, { roughness: 1 })
const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 0.6 })
const tailMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 0.5 })
const wheelGeos = {}
const wheelGeo = (r) => (wheelGeos[r] ??= new THREE.CylinderGeometry(r, r, 0.3, 16).rotateX(Math.PI / 2))
const bikeWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14).rotateX(Math.PI / 2)
const headGeo = new THREE.SphereGeometry(0.14, 10, 8)
// lots of white cars and black-and-yellow taxis, like a Mumbai junction
const CAR_COLORS = [0xe8e8e8, 0xe8e8e8, 0xe8e8e8, 0xdadada, 0x1d1d1f, 0xb3202a, 0x1f4fa8, 0x8a8f98, 0x6b4a2f, 0x2e7d5b, 0x9aa7b5]
const KIND_POOL = ['car', 'car', 'car', 'car', 'taxi', 'taxi', 'taxi', 'auto', 'auto', 'van', 'truck']

function makeVehicle(kind) {
  const g = new THREE.Group()
  const add = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z); m.castShadow = true; g.add(m); return m
  }
  const wheel = (geo, x, y, z) => {
    const w = new THREE.Mesh(geo, wheelMat); w.position.set(x, y, z); w.castShadow = true; g.add(w)
  }

  if (kind === 'bike') {
    const paint = std(pick([0x222222, 0xb3202a, 0x1f4fa8, 0xdddddd, 0x2e7d5b, 0x777777]), { metalness: 0.4, roughness: 0.5 })
    add(1.2, 0.3, 0.26, paint, 0, 0.62, 0)
    add(0.3, 0.25, 0.3, paint, 0.2, 0.85, 0)
    add(0.1, 0.1, 0.62, wheelMat, 0.62, 1.05, 0)
    add(0.7, 0.1, 0.3, wheelMat, -0.2, 0.8, 0)
    wheel(bikeWheelGeo, 0.7, 0.32, 0); wheel(bikeWheelGeo, -0.7, 0.32, 0)
    const helmet = std(pick([0x111111, 0xd33f49, 0xeeeeee, 0x1d3557, 0x4a5a3a]))
    const rider = (x) => {
      add(0.28, 0.55, 0.36, pick(shirtMats), x, 1.15, 0)
      const hd = new THREE.Mesh(headGeo, Math.random() < 0.6 ? helmet : pick(skinMats))
      hd.position.set(x + 0.05, 1.62, 0); hd.castShadow = true; g.add(hd)
    }
    rider(-0.05)
    if (Math.random() < 0.4) rider(-0.5)
    add(0.06, 0.14, 0.2, headMat, 1.0, 0.8, 0)
    add(0.06, 0.1, 0.2, tailMat, -0.95, 0.72, 0)
    return { mesh: g, len: 2, w: 0.7 }
  }

  if (kind === 'auto') {
    const [lowerC, roofC] = pick([[0x1b1b1b, 0xf2c200], [0x1f7a3a, 0xf2c200], [0xf2c200, 0x1b1b1b]])
    const lower = std(lowerC, { metalness: 0.3, roughness: 0.5 }), roof = std(roofC, { metalness: 0.3, roughness: 0.5 })
    add(2.1, 0.6, 1.3, lower, -0.1, 0.65, 0)
    add(0.9, 0.5, 0.8, lower, 0.95, 0.6, 0)
    add(1.6, 0.07, 1.45, roof, -0.3, 1.85, 0)
    for (const [x, z] of [[0.45, 0.6], [0.45, -0.6], [-1.05, 0.6], [-1.05, -0.6]]) add(0.06, 1.15, 0.06, darkMat, x, 1.3, z)
    add(0.04, 0.7, 1.1, glassMat, 0.45, 1.4, 0)
    add(0.5, 0.45, 1.1, darkMat, -0.7, 1.0, 0)
    add(0.3, 0.5, 0.4, pick(shirtMats), 0.15, 1.15, 0)
    wheel(wheelGeo(0.3), 1.1, 0.3, 0)
    wheel(wheelGeo(0.3), -0.8, 0.3, 0.62); wheel(wheelGeo(0.3), -0.8, 0.3, -0.62)
    add(0.06, 0.14, 0.3, headMat, 1.4, 0.65, 0)
    for (const sz of [-1, 1]) add(0.06, 0.14, 0.2, tailMat, -1.15, 0.7, sz * 0.5)
    return { mesh: g, len: 2.9, w: 1.5 }
  }

  let L, W, wr = 0.36, lightY = 0.6, wheelX
  if (kind === 'van') {
    L = 4.6; W = 1.9; wr = 0.38; lightY = 0.8; wheelX = [L * 0.3, -L * 0.3]
    const white = std(0xf2f2f2, { metalness: 0.3, roughness: 0.5 })
    add(L, 1.3, W, white, 0, 1.0, 0)
    add(L * 0.6, 0.5, W + 0.02, glassMat, 0.3, 1.45, 0)
    add(L + 0.02, 0.22, W + 0.02, std(0x1f4fa8), 0, 0.8, 0)
    add(0.35, 0.18, 1.2, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x3355ff, emissiveIntensity: 0.8 }), 0.3, 1.75, 0)
  } else {
    const color = kind === 'taxi' ? 0xf2c200 : kind === 'truck' ? pick([0xf2c200, 0xf2c200, 0x1f6fd1, 0xd9372b]) : pick(CAR_COLORS)
    const paint = std(color, { metalness: 0.45, roughness: 0.4 })
    if (kind === 'truck') {
      L = 7; W = 2.3; wr = 0.5; lightY = 0.9; wheelX = [L / 2 - 1.2, -L / 2 + 1.0, -L / 2 + 2.2]
      add(2.0, 2.0, W, paint, L / 2 - 1.0, 1.4, 0)
      add(0.05, 0.8, W - 0.3, glassMat, L / 2 + 0.01, 1.9, 0)
      add(4.8, 2.4, W + 0.1, paint, -L / 2 + 2.4, 1.55, 0)
    } else {
      L = 4.2; W = 1.8; wheelX = [L * 0.3, -L * 0.3]
      if (kind === 'taxi') {                               // black below, yellow above
        add(L, 0.3, W, darkMat, 0, 0.4, 0)
        add(L, 0.32, W, paint, 0, 0.71, 0)
      } else add(L, 0.6, W, paint, 0, 0.55, 0)
      add(L * 0.55, 0.5, W * 0.92, glassMat, -L * 0.06, 1.1, 0)
      add(L * 0.55 - 0.1, 0.06, W * 0.92 - 0.1, paint, -L * 0.06, 1.38, 0)
      if (kind === 'taxi')
        add(0.6, 0.18, 0.3, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffaa, emissiveIntensity: 0.5 }), -L * 0.06, 1.5, 0)
    }
  }
  for (const x of wheelX) for (const sz of [-1, 1]) wheel(wheelGeo(wr), x, wr, sz * (W / 2 - 0.05))
  for (const sz of [-1, 1]) {
    add(0.06, 0.16, 0.4, headMat, L / 2, lightY, sz * W * 0.3)
    add(0.06, 0.16, 0.4, tailMat, -L / 2, lightY, sz * W * 0.3)
  }
  return { mesh: g, len: L, w: W }
}

/* ============ people: solo shoppers, families, friends, couples, junction crowd, jaywalkers ============ */
const pg = {
  torso: new THREE.BoxGeometry(0.5, 0.65, 0.3),
  head: new THREE.SphereGeometry(0.15, 10, 8),
  leg: new THREE.BoxGeometry(0.17, 0.75, 0.2).translate(0, -0.375, 0),
  arm: new THREE.BoxGeometry(0.12, 0.6, 0.14).translate(0, -0.3, 0),
  bag: new THREE.BoxGeometry(0.3, 0.38, 0.16),
}
function makePed(kid) {
  const g = new THREE.Group()
  const shirt = pick(shirtMats), skin = pick(skinMats)
  const pants = !kid && Math.random() < 0.35 ? pick(shirtMats) : pick(pantsMats)
  const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m }
  part(pg.torso, shirt, 0, 1.075, 0)
  part(pg.head, skin, 0, 1.58, 0)
  if (kid || Math.random() < 0.35) part(pg.bag, pick(shirtMats), 0, 1.0, -0.24)
  g.userData = {
    legL: part(pg.leg, pants, -0.12, 0.75, 0), legR: part(pg.leg, pants, 0.12, 0.75, 0),
    armL: part(pg.arm, shirt, -0.31, 1.37, 0), armR: part(pg.arm, shirt, 0.31, 1.37, 0),
    kid,
  }
  g.scale.setScalar(kid ? rand(0.55, 0.68) : rand(0.92, 1.08))
  return g
}
function swing(p, amount) {
  const u = p.mesh.userData
  u.legL.rotation.x = amount; u.legR.rotation.x = -amount
  if (u.kid && p.lead) {
    u.armL.rotation.set(0, 0, -0.9); u.armR.rotation.set(0, 0, 0.9)      // holding a parent's hand
  } else if (p.runner) {
    u.armL.rotation.x = -amount * 1.4; u.armR.rotation.x = amount * 1.4
  } else {
    u.armL.rotation.x = -amount; u.armR.rotation.x = amount
  }
}

const peds = []
function newPed(kid, o = {}) {
  const mesh = makePed(kid)
  const p = {
    id: peds.length, mesh, mode: 'street', kid, r: kid ? 0.17 : 0.27,
    x: 0, z: 0, vx: 0, vz: 0, dir: 1, speed: kid ? rand(0.9, 1.2) : rand(0.8, 1.5),
    tx: rand(-6.5, 6.5), t: rand(0, 5), pause: 0, phase: rand(0, 6), ph: rand(0, 6), yaw: 0,
    lead: null, off: null, group: null, runner: false, ...o,
  }
  p.yaw = p.dir > 0 ? 0 : Math.PI
  scene.add(mesh); peds.push(p)
  return p
}
function spawnGroup(spec) {
  const dir = Math.random() < 0.5 ? 1 : -1
  const x = rand(-5, 5), z = rand(ZMIN + 10, ZMAX - 10)
  const grp = {}
  const leader = newPed(spec[0].kid, { x, z, dir, group: grp, speed: rand(0.8, 1.15), tx: x })
  for (const s of spec.slice(1))
    newPed(s.kid, { x: x + s.off.x, z: z + s.off.z * dir, dir, lead: leader, off: s.off, group: grp })
}
for (let i = 0; i < SOLO_PEDS; i++) {
  const dir = Math.random() < 0.5 ? 1 : -1
  newPed(false, { x: rand(-6.5, 6.5), z: rand(ZMIN + 5, ZMAX - 5), dir })
}
for (let i = 0; i < FAMILIES; i++) {
  const spec = [{ kid: false }, { kid: false, off: { x: 1.05, z: 0 } }, { kid: true, off: { x: 0.52, z: 0.05 } }]
  if (Math.random() < 0.5) spec.push({ kid: true, off: { x: 0.52, z: -0.95 } })
  spawnGroup(spec)
}
for (let i = 0; i < MOTHERS; i++) spawnGroup([{ kid: false }, { kid: true, off: { x: 0.55, z: 0.1 } }])
for (let i = 0; i < FRIENDS; i++) {
  const all = [{ kid: false, off: { x: 0.95, z: 0 } }, { kid: false, off: { x: -0.95, z: -0.35 } }, { kid: false, off: { x: 0.5, z: -1.0 } }]
  spawnGroup([{ kid: false }, ...all.slice(0, 2 + Math.floor(Math.random() * 2))])
}
for (let i = 0; i < COUPLES; i++) spawnGroup([{ kid: false }, { kid: false, off: { x: 0.9, z: 0 } }])

// junction crowd: follow a walking graph, wait at the kerb for the walk signal, cross on the zebras
const nodes = [], nodeMap = {}
const addNode = (key, x, z) => { const n = { key, pos: new THREE.Vector2(x, z), links: [] }; nodes.push(n); nodeMap[key] = n }
const link = (a, b, cross = null) => {
  nodeMap[a].links.push({ to: nodeMap[b], cross }); nodeMap[b].links.push({ to: nodeMap[a], cross })
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  addNode(`A_${sx}_${sz}`, sx * 6.5, Z0 + sz * 10)
  addNode(`B_${sx}_${sz}`, sx * 10, Z0 + sz * 8.5)
  addNode(`FA_${sx}_${sz}`, sx * 6.5, Z0 + sz * 50)
  addNode(`FB_${sx}_${sz}`, sx * 60, Z0 + sz * 8.5)
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  link(`A_${sx}_${sz}`, `B_${sx}_${sz}`)
  link(`A_${sx}_${sz}`, `FA_${sx}_${sz}`)
  link(`B_${sx}_${sz}`, `FB_${sx}_${sz}`)
  if (sx === -1) link(`A_-1_${sz}`, `A_1_${sz}`, 'm')
  if (sz === -1) link(`B_${sx}_-1`, `B_${sx}_1`, 'c')
}
function pickNext(p) {
  let options = p.node.links.filter((l) => l.to !== p.prev)
  if (!options.length) options = p.node.links
  p.link = pick(options)
  p.go = !p.link.cross
  p.pause = p.node.key.startsWith('F') ? rand(1, 4) : rand(0, 1.2)
}
for (let i = 0; i < JUNCTION_PEDS; i++) {
  const node = pick(nodes)
  const p = newPed(false, { mode: 'node', node, prev: null, x: node.pos.x + rand(-0.6, 0.6), z: node.pos.y + rand(-0.6, 0.6) })
  pickNext(p); p.pause = rand(0, 2)
}

// jaywalkers: walk out into the traffic wherever they like, ignoring the signal, some of them running
function jayTarget(p) {
  p.s = -p.s
  if (p.jaxis === 'c') {                                   // across the cross road
    let x = clamp(p.x + rand(-14, 14), -95, 95)
    if (Math.abs(x) < 14) x = (x >= 0 ? 1 : -1) * rand(14, 20)
    p.jx = x; p.jz = Z0 + p.s * 8.6
  } else {                                                 // across the market street
    p.jz = clamp(p.z + rand(-10, 10), p.zlo, p.zhi)
    p.jx = p.s * 6.4
  }
  p.pause = rand(0.4, 3); p.jt = 0
}
for (let i = 0; i < JAY_PEDS; i++) {
  const jaxis = i % 3 === 2 ? 'm' : 'c'
  const s = Math.random() < 0.5 ? 1 : -1
  const runner = Math.random() < 0.2
  const p = newPed(false, { mode: 'jay', jaxis, s, jt: 0, runner })
  p.speed = runner ? rand(2.4, 3.0) : rand(1.3, 2.1)
  if (jaxis === 'c') { p.x = (Math.random() < 0.5 ? 1 : -1) * rand(14, 90); p.z = Z0 + s * 8.6 }
  else {
    const before = Math.random() < 0.5
    p.zlo = before ? Z0 - 70 : Z0 + 15; p.zhi = before ? Z0 - 22 : ZEND - 8
    p.z = rand(p.zlo, p.zhi); p.x = s * 6.4
  }
  jayTarget(p); p.pause = rand(0, 4)
}

/* ============ traffic ============ */
const lanes = []
const cars = []
function addLane(def) {
  def.nx = -def.hz; def.nz = def.hx; def.cars = []
  lanes.push(def)
  const n = def.n, nq = def.queue || 0
  let qpos = def.stopS - 1.4
  const spec = []
  for (let i = 0; i < n; i++) spec.push(makeVehicleFor(def))
  // queued cars first (bumper to bumper behind the stop line), the rest spread behind them
  for (let i = 0; i < nq && i < n; i++) { spec[i].s = qpos - spec[i].len / 2; qpos -= spec[i].len + rand(1.4, 2.4) }
  const rest = n - nq
  const spacing = Math.max(9, (qpos - 14) / Math.max(rest, 1))
  for (let i = nq; i < n; i++) {
    const sp = spec[i]
    if (def.axis === 'm') {
      let s = i * (def.length / n) + rand(0, 6)
      if (s + sp.len / 2 > def.stopS - 1 && s - sp.len / 2 < def.stopS + 26) s = def.stopS - sp.len / 2 - 2 - rand(0, 4)
      sp.s = s
    } else sp.s = qpos - 12 - (i - nq) * spacing - rand(0, 2)
  }
  for (const sp of spec) {
    const car = {
      mesh: sp.mesh, len: sp.len, w: sp.w, lane: def, vmax: sp.vmax, s: sp.s, v: sp.s > def.stopS - 70 && nq ? 0 : sp.vmax * 0.5,
      waiting: false, wait: 0, active: true, bike: sp.bike, ph: rand(0, 6), pitch: 0, y: 0,
      hx: def.hx, hz: def.hz, nx: def.nx, nz: def.nz, cx: 0, cz: 0,
    }
    car.cx = def.x0 + def.hx * car.s; car.cz = def.z0 + def.hz * car.s
    if (car.s - car.len / 2 < 0) { car.waiting = true; car.active = false; car.wait = rand(1, 8); car.mesh.visible = false }
    def.cars.push(car); cars.push(car); scene.add(car.mesh)
  }
}
function makeVehicleFor(def) {
  const kind = def.bike ? 'bike' : pick(KIND_POOL)
  const { mesh, len, w } = makeVehicle(kind)
  const vmax = def.axis === 'm'
    ? (kind === 'bike' ? rand(4, 7) : kind === 'auto' ? rand(3.5, 5.5) : rand(3, 5))
    : (kind === 'bike' ? rand(9, 13) : kind === 'auto' ? rand(8, 10) : rand(8, 12))
  return { mesh, len, w, vmax, bike: kind === 'bike', s: 0 }
}
// the market street: one-way towards the junction, crawling through the crowd
for (const [x, bike] of [[-2.4, false], [-0.2, false], [2.0, true], [3.9, true]])
  addLane({ x0: x, z0: -HALF, hx: 0, hz: 1, yaw: -Math.PI / 2, length: ZEND + HALF, stopS: Z0 - STOPD + HALF, axis: 'm', bike, n: bike ? BIKES_PER_LANE : CARS_PER_LANE })
// the cross road: two-way, left-hand traffic, packed with queued vehicles
for (const off of [1.75, 5.25]) {
  addLane({ x0: -XL, z0: Z0 - off, hx: 1, hz: 0, yaw: 0, length: XL * 2, stopS: XL - STOPD, axis: 'c', bike: false, n: CROSS_CARS, queue: 6 })
  addLane({ x0: XL, z0: Z0 + off, hx: -1, hz: 0, yaw: Math.PI, length: XL * 2, stopS: XL - STOPD, axis: 'c', bike: false, n: CROSS_CARS, queue: 6 })
}
addLane({ x0: -XL, z0: Z0 - 3.5, hx: 1, hz: 0, yaw: 0, length: XL * 2, stopS: XL - STOPD, axis: 'c', bike: true, n: CROSS_BIKES, queue: 4 })
addLane({ x0: XL, z0: Z0 + 3.5, hx: -1, hz: 0, yaw: Math.PI, length: XL * 2, stopS: XL - STOPD, axis: 'c', bike: true, n: CROSS_BIKES, queue: 4 })

const occ = { m: 0, c: 0 }
function updateOcc() {
  occ.m = occ.c = 0
  for (const c of cars) {
    if (!c.active) continue
    if (Math.abs(c.cx) < ROAD_HW + 1.5 && Math.abs(c.cz - Z0) < CROSS_HW + 1.2) occ[c.lane.axis]++
  }
}

function updateCar(c, dt) {
  const lane = c.lane
  if (c.waiting) {
    c.active = false
    c.wait -= dt
    if (c.wait <= 0 && lane.cars.every((o) => o === c || o.waiting || o.s - o.len / 2 > 8)) {
      c.waiting = false; c.active = true; c.s = -c.len / 2; c.v = Math.min(c.vmax, 3); c.mesh.visible = true
    }
    return
  }
  const front = c.s + c.len / 2
  let room = Infinity

  for (const o of lane.cars) {                              // keep a gap to the vehicle ahead
    if (o === c || o.waiting || o.s <= c.s) continue
    room = Math.min(room, (o.s - o.len / 2) - front - 1.6)
  }
  const fx = c.cx + lane.hx * c.len / 2, fz = c.cz + lane.hz * c.len / 2
  for (const p of peds) {                                   // stop for anyone in, or about to step into, our path
    const rx = p.x - fx, rz = p.z - fz
    if (rx > 32 || rx < -32 || rz > 32 || rz < -32) continue
    const f = rx * lane.hx + rz * lane.hz
    if (f < -0.3 || f > 30) continue
    const l = rx * lane.nx + rz * lane.nz
    const tt = Math.min(f / Math.max(c.v, 0.8), 1.2)
    const lv = p.vx * lane.nx + p.vz * lane.nz
    if (Math.min(Math.abs(l), Math.abs(l + lv * tt)) < c.w / 2 + p.r + 0.3) room = Math.min(room, f - 1.0)
  }

  const light = signal[lane.axis]
  const toLine = lane.stopS - front
  if (light !== 'green') {
    if (toLine > -0.3 && (light === 'red' || toLine > (c.v * c.v) / 9)) room = Math.min(room, Math.max(toLine, 0))
  } else if (toLine > 0 && toLine < 40 && occ[lane.axis === 'm' ? 'c' : 'm'] > 0) {
    room = Math.min(room, toLine)                           // green, but the junction is still clearing
  }

  let cap = c.vmax
  if (lane.axis === 'm') cap *= 1 + 1.2 * clamp((fz - (Z0 - 70)) / 30, 0, 1)     // speed up as the crowd thins
  if (potholeDepth(c.cx, c.cz) > 0.03 || potholeDepth(c.cx + lane.hx * 2.5, c.cz + lane.hz * 2.5) > 0.03 ||
      potholeDepth(c.cx + lane.hx * 5, c.cz + lane.hz * 5) > 0.03) cap *= 0.55        // ease through potholes
  const target = Math.min(cap, Math.sqrt(2 * 4 * Math.max(room, 0)))
  c.v = c.v < target ? Math.min(target, c.v + 2.5 * dt) : Math.max(target, c.v - 8 * dt)
  c.s += c.v * dt

  const wob = c.bike ? Math.sin(T * 1.3 + c.ph) * 0.15 : 0
  c.cx = lane.x0 + lane.hx * c.s + lane.nx * wob
  c.cz = lane.z0 + lane.hz * c.s + lane.nz * wob
  // the body dips and pitches as the wheels drop into potholes
  const q = c.len * 0.35
  const hF = -potholeDepth(c.cx + lane.hx * q, c.cz + lane.hz * q), hR = -potholeDepth(c.cx - lane.hx * q, c.cz - lane.hz * q)
  const k = Math.min(1, dt * 12)
  c.pitch += (Math.atan2(hF - hR, c.len * 0.7) - c.pitch) * k
  c.y += ((hF + hR) / 2 - c.y) * k
  c.mesh.position.set(c.cx, 0.03 + c.y, c.cz)
  c.mesh.rotation.set(0, lane.yaw, c.pitch)
  if (c.s > lane.length + c.len / 2) { c.waiting = true; c.active = false; c.wait = rand(0.5, 4); c.mesh.visible = false }
}

/* ============ pedestrian physics ============ */
function updatePeds(dt) {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i]

    // what this person wants to do
    let dvx = 0, dvz = 0
    if (p.mode === 'node') {
      const tgt = p.link.to.pos
      const ddx = tgt.x - p.x, ddz = tgt.y - p.z
      const dist = Math.hypot(ddx, ddz)
      if (dist < 0.7) { p.prev = p.node; p.node = p.link.to; pickNext(p) }
      else if (p.pause > 0) p.pause -= dt
      else {
        if (!p.go) {                                         // wait at the kerb for a safe gap
          const ax = p.link.cross
          if (signal[ax] === 'red' && redElapsed(ax) > 1 && redRemaining(ax) > dist / p.speed + 1) p.go = true
        }
        if (p.go) { dvx = ddx / dist * p.speed; dvz = ddz / dist * p.speed }
      }
      p.dir = p.vz >= 0 ? 1 : -1
    } else if (p.mode === 'jay') {                           // straight across, signal or no signal
      const ddx = p.jx - p.x, ddz = p.jz - p.z
      const dist = Math.hypot(ddx, ddz)
      p.jt += dt
      if (dist < 1.3 || p.jt > 16) jayTarget(p)
      else if (p.pause > 0) p.pause -= dt
      else { dvx = ddx / dist * p.speed; dvz = ddz / dist * p.speed }
      p.dir = p.vz >= 0 ? 1 : -1
    } else if (p.lead) {                                     // stay with the group
      const L = p.lead
      p.dir = L.dir
      const tx = L.x + p.off.x
      const tz = L.z + (p.off.z + (p.kid ? Math.sin(T * 1.7 + p.ph) * 0.35 : 0)) * L.dir
      dvx = clamp(L.vx + (tx - p.x) * 1.6, -2.2, 2.2)
      dvz = clamp(L.vz + (tz - p.z) * 1.6, -2.2, 2.2)
    } else {
      if (p.pause > 0) p.pause -= dt
      else { dvz = p.dir * p.speed; dvx = clamp((p.tx - p.x) * 0.8, -0.7, 0.7) }
    }
    let ax = (dvx - p.vx) / 0.4, az = (dvz - p.vz) / 0.4

    // other people: personal space, passing on the left; group members keep close
    for (let j = 0; j < peds.length; j++) {
      if (j === i) continue
      const q = peds[j]
      let dz = p.z - q.z; if (dz > 1.6 || dz < -1.6) continue
      let dx = p.x - q.x; if (dx > 1.6 || dx < -1.6) continue
      let d = Math.sqrt(dx * dx + dz * dz)
      if (d > 1.6) continue
      if (d < 0.01) { dx = Math.random() - 0.5; dz = Math.random() - 0.5; d = Math.hypot(dx, dz) + 1e-3 }
      const nx = dx / d, nz = dz / d
      const same = p.group && p.group === q.group
      const rs = p.r + q.r
      const w = (0.4 + 0.3 * (1 - nz * p.dir)) * (same ? 0.15 : 1)
      const mag = 3.0 * Math.exp((rs - d) / 0.35) * w
      ax += nx * mag + p.dir * mag * 0.35
      az += nz * mag
      if (d < rs * (same ? 0.85 : 1)) { const f = 25 * (rs - d); ax += nx * f; az += nz * f }
    }

    // vehicles: dodge sideways before they arrive, and never stand inside one
    for (let k = 0; k < cars.length; k++) {
      const c = cars[k]
      if (!c.active) continue
      const rx = p.x - c.cx, rz = p.z - c.cz
      if (rx > 24 || rx < -24 || rz > 24 || rz < -24) continue
      const f = rx * c.hx + rz * c.hz, l = rx * c.nx + rz * c.nz
      const hl = c.len / 2, hw = c.w / 2
      const Lk = 2.5 + c.v * 1.2
      if (f > hl + Lk || f < -hl - 1) continue
      if (l > hw + 1.2 || l < -hw - 1.2) continue
      const gap = f - hl
      if (gap > -0.5 && Math.abs(l) < hw + 0.9) {
        const sgn = Math.abs(l) < 0.05 ? (p.id % 2 ? 1 : -1) : Math.sign(l)
        const mag = 6 * (1 - Math.max(gap, 0) / Lk)
        ax += sgn * mag * c.nx; az += sgn * mag * c.nz
      }
      const qf = clamp(f, -hl, hl), ql = clamp(l, -hw, hw)
      const df = f - qf, dl = l - ql, d = Math.hypot(df, dl)
      if (d < 1e-4) {                                        // inside the body: push out the nearest side
        let nf = f, nl = l
        if (hw - Math.abs(l) < hl - Math.abs(f)) nl = (l >= 0 ? 1 : -1) * (hw + p.r)
        else nf = (f >= 0 ? 1 : -1) * (hl + p.r)
        p.x = c.cx + nf * c.hx + nl * c.nx; p.z = c.cz + nf * c.hz + nl * c.nz
      } else if (d < p.r + 0.9) {
        const wx = (df * c.hx + dl * c.nx) / d, wz = (df * c.hz + dl * c.nz) / d
        const mag = 7 * Math.exp(-(d - p.r) / 0.3)
        ax += wx * mag; az += wz * mag
        if (d < p.r) { p.x += wx * (p.r - d); p.z += wz * (p.r - d) }
      }
    }

    // lamp posts, stall tables, mannequins, signal poles
    for (const o of obstacles) {
      const dz = p.z - o.z; if (dz > 2 || dz < -2) continue
      const dx = p.x - o.x; if (dx > 2 || dx < -2) continue
      const d = Math.hypot(dx, dz) + 1e-4, rr = o.r + p.r
      if (d > rr + 0.8) continue
      const nx = dx / d, nz = dz / d
      const mag = 5 * Math.exp(-(d - rr) / 0.3)
      ax += nx * mag; az += nz * mag
      if (d < rr) { p.x += nx * (rr - d); p.z += nz * (rr - d) }
    }

    if (p.mode === 'street') {                               // shop fronts act as a wall
      if (p.x > 6.6) ax -= (p.x - 6.6) * 25
      else if (p.x < -6.6) ax += (-6.6 - p.x) * 25
    }

    const am = Math.hypot(ax, az)
    if (am > 10) { ax *= 10 / am; az *= 10 / am }
    p.vx += ax * dt; p.vz += az * dt
    const vcap = p.runner ? 3.2 : 2.4
    const sp0 = Math.hypot(p.vx, p.vz)
    if (sp0 > vcap) { p.vx *= vcap / sp0; p.vz *= vcap / sp0 }
    p.x += p.vx * dt; p.z += p.vz * dt
    if (p.mode === 'street') {
      if (p.x > 6.9) { p.x = 6.9; p.vx = 0 } else if (p.x < -6.9) { p.x = -6.9; p.vx = 0 }
      if (!p.lead) {
        p.t -= dt
        if (p.t <= 0) {
          p.t = rand(2, 6); p.tx = rand(-6.8, 6.8)
          if (Math.abs(p.x) > 5.3 && Math.random() < 0.4) p.pause = rand(1, 4)
        }
        if (p.z > ZMAX && p.dir > 0) p.dir = -1
        else if (p.z < ZMIN && p.dir < 0) p.dir = 1
      }
    }

    // visuals: face the way you're moving, stand on the right surface, stride with your speed
    const sp = Math.hypot(p.vx, p.vz)
    if (sp > 0.15) {
      const want = Math.atan2(p.vx, p.vz)
      const diff = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw))
      p.yaw += diff * Math.min(1, dt * 8)
    }
    const onRoad = Math.abs(p.x) < ROAD_HW || Math.abs(p.z - Z0) < CROSS_HW
    const y = onRoad ? 0.03 - potholeDepth(p.x, p.z) * 0.6 : 0.15
    p.mesh.position.set(p.x, y, p.z)
    p.mesh.rotation.y = p.yaw
    p.phase += dt * sp * 5.5 / (p.kid ? 0.7 : 1)
    swing(p, Math.sin(p.phase) * Math.min(0.6, sp * 0.5))
  }
}
for (let k = 0; k < 40; k++) updatePeds(0.05)    // let the crowd settle so nobody starts inside a vehicle or a stall

/* ============ walking the street: scroll, W/S, buttons ============ */
function travel(dz) {
  const nz = clamp(controls.target.z + dz, -125, Z0 + 55)
  const d = nz - controls.target.z
  controls.target.z += d; camera.position.z += d
}
function setView(pos, target) {
  camera.position.set(...pos); controls.target.set(...target); controls.update()
}
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault()
  const dy = e.deltaY || e.deltaX
  if (e.shiftKey || e.ctrlKey) {
    const off = camera.position.clone().sub(controls.target)
    off.multiplyScalar(clamp(1 + dy * 0.001, 0.5, 2))
    off.setLength(clamp(off.length(), 3, 140))
    camera.position.copy(controls.target).add(off)
  } else travel(dy * 0.08)
}, { passive: false })
const keys = {}
addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true })
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false })
document.getElementById('goStart')?.addEventListener('click', () => setView([1.5, 3.2, -105], [0, 3, -70]))
document.getElementById('goJunction')?.addEventListener('click', () => setView([-28, 14, Z0 - 30], [8, 1, Z0 + 2]))

/* ============ day / night ============ */
const btn = document.getElementById('toggle')
function setNight(n) {
  night = n
  scene.background.set(n ? 0x070b18 : DAY_SKY)
  scene.fog.color.copy(scene.background)
  hemi.intensity = n ? 0.3 : 1.3
  hemi.color.set(n ? 0x5a6aa0 : 0xffffff)
  sun.intensity = n ? 0.3 : 2.0
  sun.color.set(n ? 0x8fa8ff : 0xfff4e0)
  bulbMat.emissiveIntensity = n ? 4 : 0
  headMat.emissiveIntensity = n ? 4 : 0.6
  tailMat.emissiveIntensity = n ? 2.5 : 0.5
  glow.forEach(([m, v]) => (m.emissiveIntensity = n ? v : 0))
  nightLights.forEach((l) => (l.intensity = n ? 500 : 0))
  btn.textContent = n ? '☀️ Day' : '🌙 Night'
}
btn.addEventListener('click', () => setNight(!night))
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'n') setNight(!night) })

/* ============ main loop ============ */
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
})

let last = performance.now()
renderer.setAnimationLoop((now) => {
  const dt = Math.min((now - last) / 1000, 0.05)
  last = now
  T += dt
  if (keys.w || keys.arrowup) travel(18 * dt)
  if (keys.s || keys.arrowdown) travel(-18 * dt)
  updateSignal(dt)
  updateLamps()
  updateOcc()
  for (const c of cars) updateCar(c, dt)
  updatePeds(dt)
  controls.update()
  sun.target.position.copy(controls.target)
  sun.position.copy(controls.target).add(SUN_OFFSET)
  renderer.render(scene, camera)
})