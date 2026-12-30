// The picture is built in this order:
//   shadow map -> (mirrored world for water) -> G-buffer at full resolution
//   -> one lighting pass that also weaves characters into every surface and draws broken contours
//   -> strokes: leaves, straw, grass, fur, all depth-tested and antialiased -> haloes, rain, sparks
//   -> bloom and grading
import * as THREE from 'three';
import { clamp, hypot2, smooth } from '../core/math';
import { GROUND_BY_ID, MATS } from '../world/materials';
import { biomeWeights } from '../world/overworld';
import { F, LightDef, NOWATER, Realm, SHAPE_ID, SHAPES, TREE_DIM, TREE_KINDS } from '../world/realm';
import { Dress, DS, dressChunk } from './dress';
import { treeTemplates } from './flora';
import { clipmap, unitShapes } from './geometry';
import { makeGlyphAtlas, TILE_H } from './glyphs';
import * as S from './glsl';

export interface Env {
  sunDir: THREE.Vector3; sunCol: THREE.Vector3; moonDir: THREE.Vector3;
  ambSky: THREE.Vector3; ambGround: THREE.Vector3;
  fog: THREE.Vector4; fogSun: THREE.Vector3; night: number; stars: number; wet: number; rain: number; precip: number;
  wind: THREE.Vector3; shadow: boolean;
}
export interface CamState { x: number; y: number; z: number; yaw: number; pitch: number; dist: number; fov: number }
/** fixed: a lamp of the realm. Its light is already in the lamp map; here it only glints and glows. */
export interface PLight { x: number; y: number; z: number; r: number; g: number; b: number; power: number; radius: number; fixed?: boolean; night?: boolean }
/** scale: device pixel cap, cell: glyph height in css pixels, detail: 0..1 stroke density */
export interface Quality { scale: number; cell: number; grass: number; detail: number; shadows: boolean; reflections: boolean; far: number; msaa: number }

const CH = 48; // chunk size in metres
const GREY = 512; // flag bit: dynamic part (skips weathering and cutaway)
const LOD: [number, number][] = [[1, 1], [0.34, 1.65], [0.10, 2.9]]; // share of strokes, width

interface Chunk { cx: number; cz: number; meshes: { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; n: number; n1: number; n2: number }[]; ids: number[]; dress?: { d: Dress; mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; k: number } }
interface TreeKindSet { solid: { mesh: THREE.Mesh; a: Float32Array; b: Float32Array; geo: THREE.InstancedBufferGeometry; max: number }[]; leaf: THREE.Mesh[]; first: number; n: number; rad: number; top: number }

export class Renderer {
  gl: THREE.WebGLRenderer;
  q: Quality = { scale: 2.25, cell: 6, grass: 1, detail: 1, shadows: true, reflections: true, far: 420, msaa: 4 };
  // shared uniforms: every material references these same objects
  u: Record<string, THREE.IUniform> = {};
  private scene = new THREE.Scene(); private paint = new THREE.Scene(); private fs = new THREE.Scene();
  private dummy = new THREE.Camera(); private fsMesh: THREE.Mesh; private litMesh: THREE.Mesh; private solidStrokes = new THREE.Group(); private airStrokes = new THREE.Group();
  private rtG!: THREE.WebGLRenderTarget; private rtMain!: THREE.WebGLRenderTarget; private rtR!: THREE.WebGLRenderTarget; private rtRL!: THREE.WebGLRenderTarget; private rtB: THREE.WebGLRenderTarget[] = [];
  private rtS!: THREE.WebGLRenderTarget; private mBloom: THREE.RawShaderMaterial; private mFinal: THREE.RawShaderMaterial;
  private mTerrain: THREE.RawShaderMaterial; private mWater: THREE.RawShaderMaterial; private mPart: THREE.RawShaderMaterial; private mCloth: THREE.RawShaderMaterial; private mTree: THREE.RawShaderMaterial; private mDress: THREE.RawShaderMaterial; private mLeaf: THREE.RawShaderMaterial;
  private shapes = unitShapes(); private strip3: { p: THREE.BufferAttribute; i: THREE.BufferAttribute };
  private realm!: Realm;
  private tHeight!: THREE.DataTexture; private tKind!: THREE.DataTexture; private tFire!: THREE.DataTexture; private tShade!: THREE.DataTexture; private tLamp!: THREE.DataTexture; private tTree: THREE.DataTexture; private treeData = new Float32Array(512 * 16 * 4);
  private hwData!: Float32Array; private fireData!: Uint8Array; private shadeData!: Uint8Array; private lampData!: Uint16Array; private lampN = 1024; private lampSet: LightDef[] = []; private dirty: [number, number, number, number] | null = null;
  private terrain: THREE.Mesh[] = []; private terrainGeo = new Map<string, THREE.BufferGeometry>();
  private chunks = new Map<number, Chunk>(); private chunkParts = new Map<number, number[]>();
  private partSlot = new Map<number, { geo: THREE.InstancedBufferGeometry; slot: number }>();
  private treeChunks = new Map<number, number[]>(); private kinds: TreeKindSet[][] = []; private nearTrees: number[] = []; private treeDirty = true; private lastTree = { x: 1e9, z: 1e9 };
  dyn: DynBatch; ghosts: DynBatch; hair: HairBatch; halos: HaloBatch;
  private grass: THREE.Mesh[] = []; private rain: THREE.Mesh;
  particles: ParticleSystem; ribbons: RibbonSystem;
  W = 1; H = 1; dpr = 1;
  cam: CamState = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.9, dist: 22, fov: 0.7 };
  camPos = new THREE.Vector3(); right = new THREE.Vector3(); up = new THREE.Vector3(); fwd = new THREE.Vector3();
  vp = new THREE.Matrix4(); proj = new THREE.Matrix4(); view = new THREE.Matrix4();
  private frustum = new THREE.Frustum();
  fx = { hurt: 0, desat: 0, flash: 0, flashCol: new THREE.Vector3(1, 1, 1), shake: 0 };
  private litCount = 0; private tick = 0;
  stats = { calls: 0, tris: 0, dress: 0, leaves: 0 };
  /** build every chunk in range at once (previews) */
  eager = false;

  constructor(public canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.gl.autoClear = false; this.gl.info.autoReset = false; this.gl.sortObjects = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.toneMapping = THREE.NoToneMapping;
    const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4(), v2 = () => new THREE.Vector2(), m4 = () => new THREE.Matrix4();
    const U = (n: string, v: any) => (this.u[n] = { value: v });
    U('uVP', m4()); U('uCam', v3()); U('uTime', 0); U('uFocus', v3()); U('uPass', 0); U('uClip', v4()); U('uWorld', v4()); U('uWind', new THREE.Vector3(0.7, 0.7, 0.3)); U('uNight', 0); U('uExp', 1.4); U('uBiome', v4()); U('uPx', v4());
    U('tHeight', null); U('tKind', null); U('tFire', null); U('tShade', null); U('tLamp', null); U('uLampK', 0); U('tPal', this.palette());
    U('uPlayer', v4()); U('uInside', 0); U('uCutY', 1e9); U('uGrid', v2()); U('uInterior', 0);
    U('uLP', Array.from({ length: S.MAXL }, v4)); U('uLC', Array.from({ length: S.MAXL }, v4)); U('uLN', 0);
    U('uSunDir', v3()); U('uSunCol', v3()); U('uAmbSky', v3()); U('uAmbGround', v3()); U('uFog', v4()); U('uFogSun', v3()); U('tShadow', null); U('uShadowVP', m4()); U('uShadowOn', 0);
    U('g0', null); U('g1', null); U('g2', null); U('gD', null); U('tRefl', null); U('uReflY', v4()); U('uStars', 0); U('uWetness', 0); U('uMoonDir', v3()); U('uRay0', v3()); U('uRayX', v3()); U('uRayY', v3()); U('uNF', new THREE.Vector4(0.5, 1200, 1, 1)); U('uAscii', 1); U('uMist', 0);
    U('tAtlas', makeGlyphAtlas()); U('uPush', Array.from({ length: 8 }, v4)); U('uGCenter', v2()); U('uGrassOn', 1); U('uRain', v4());

    const mat = (vs: string, fs: string, extra: Record<string, THREE.IUniform> = {}, o: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.u, ...extra }, side: THREE.DoubleSide, ...o });
    this.mTerrain = mat(S.TERRAIN_VS, S.TERRAIN_FS, { uIsWater: { value: 0 } }); this.mWater = mat(S.TERRAIN_VS, S.TERRAIN_FS, { uIsWater: { value: 1 } });
    this.mPart = mat(S.PART_VS, S.PART_FS, { uCloth: { value: 0 } }); this.mCloth = mat(S.PART_VS, S.PART_FS, { uCloth: { value: 1 } }); this.mTree = mat(S.TREE_VS, S.TREE_FS);
    const pass = { depthTest: false, depthWrite: false };
    this.mBloom = mat(S.FS_VS, S.BLOOM_FS, { t: { value: null }, uDir: { value: v2() }, uThresh: { value: 0 } }, pass);
    this.mFinal = mat(S.FS_VS, S.FINAL_FS, { tMain: { value: null }, tB1: { value: null }, tB2: { value: null }, uFx: { value: v4() }, uFlashCol: { value: v3() } }, pass);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.fsMesh = this.add(this.fs, new THREE.Mesh(tri, this.mBloom)); this.paint.matrixAutoUpdate = false;
    this.litMesh = this.add(this.paint, new THREE.Mesh(tri, mat(S.FS_VS, S.LIGHT_FS, {}, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }))); this.paint.add(this.solidStrokes, this.airStrokes);

    this.strip3 = { p: new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, -1, 1, 0, 1, 1, 0]), 3), i: new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]), 1) };
    const strip = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.strip3.p); g.setIndex(this.strip3.i); return g; };

    // trees: solids per variant, every stroke of every variant in one texture
    const tt = treeTemplates(); let total = 0; for (const k of TREE_KINDS) for (const t of tt[k]) total += t.n; const rows = Math.ceil((total * 3) / 1024), sd = new Float32Array(1024 * rows * 4); let at = 0;
    const tS = new THREE.DataTexture(sd, 1024, rows, THREE.RGBAFormat, THREE.FloatType); this.tTree = new THREE.DataTexture(this.treeData, 512, 16, THREE.RGBAFormat, THREE.FloatType); for (const t of [tS, this.tTree]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; }
    this.mLeaf = mat(S.LEAF_VS, S.STROKE_FS, { tStroke: { value: tS }, tTree: { value: this.tTree }, uLeaf: { value: v4() }, uWk: { value: 1 } });
    this.mDress = mat(S.DRESS_VS, S.STROKE_FS, { uOrg: { value: v3() }, uSc: { value: new THREE.Vector4(DS.p, DS.y, DS.d, DS.w) }, uWk: { value: 1 } });
    this.kinds = TREE_KINDS.map((k) => tt[k].map((t) => {
      const first = at; sd.set(t.strokes, at * 12); at += t.n; const max = k === 'giant' ? 24 : 260;
      const solid = [t.hi, t.lo].map((src) => { const g = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'color', 'aux']) g.setAttribute(n, src.attributes[n]); const a = new Float32Array(max * 4), b = new Float32Array(max * 2); g.setAttribute('iTree', new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iTree2', new THREE.InstancedBufferAttribute(b, 2).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return { mesh: this.add(this.scene, new THREE.Mesh(g, this.mTree)), a, b, geo: g, max }; });
      const leaf = LOD.map(([, w]) => { const m = this.add(this.solidStrokes, new THREE.Mesh(strip(), this.mLeaf)); m.userData = { leaf: new THREE.Vector4(), w }; m.onBeforeRender = () => { const un = this.mLeaf.uniforms; un.uLeaf.value.copy(m.userData.leaf); un.uWk.value = w; this.mLeaf.uniformsNeedUpdate = true; }; m.visible = false; return m; });
      return { solid, leaf, first, n: t.n, rad: t.rad, top: t.top };
    })); tS.needsUpdate = true;
    for (let i = 0; i < 3; i++) this.grass.push(this.add(this.solidStrokes, new THREE.Mesh(strip(), mat(S.GRASS_VS, S.STROKE_FS, { uRing: { value: v3() } }))));
    this.hair = new HairBatch(strip(), mat(S.DRESS_VS, S.STROKE_FS, { uOrg: { value: v3() }, uSc: { value: new THREE.Vector4(1, 1, 1, 1) }, uWk: { value: 1 } }), this.solidStrokes);
    this.dyn = new DynBatch(this.shapes, this.mPart, this.scene, GREY);

    const quadG = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); return g; };
    const over = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
    this.halos = new HaloBatch(quadG(), mat(S.HALO_VS, S.HALO_FS, {}, { ...over, blendDst: THREE.OneFactor }), this.airStrokes);
    this.ghosts = new DynBatch(this.shapes, mat(S.PART_VS, S.GHOST_FS, { uCloth: { value: 0 } }, { ...over, blendDst: THREE.OneFactor }), this.airStrokes, GREY, 400);
    const rg = quadG(); rg.instanceCount = 2600; this.rain = this.add(this.airStrokes, new THREE.Mesh(rg, mat(S.RAIN_VS, S.RAIN_FS, {}, over)));
    this.particles = new ParticleSystem(mat(S.PART_SYS_VS, S.PART_SYS_FS, {}, over), this.airStrokes);
    this.ribbons = new RibbonSystem((dash) => mat(S.RIBBON_VS, S.RIBBON_FS, { uDash: { value: dash } }, over), this.airStrokes);
    this.resize();
  }
  private add<T extends THREE.Mesh>(s: THREE.Object3D, m: T): T { m.frustumCulled = false; m.matrixAutoUpdate = false; s.add(m); return m; }
  private depthTex(w: number, h: number) { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; }
  private palette() {
    const d = new Uint8Array(64 * 4 * 4); const px = (i: number, r: number, c: number, a: number) => d.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, a], (r * 64 + i) * 4);
    GROUND_BY_ID.forEach((g, i) => { px(i, 0, g.color, MATS[g.mat].id); px(i, 1, g.color2, Math.round(g.blades * 255)); px(i, 2, g.blade, Math.round(g.bladeH * 127)); px(i, 3, g.blade2, 0); });
    const t = new THREE.DataTexture(d, 64, 4); t.needsUpdate = true; return t;
  }

  resize() {
    const css = [this.canvas.clientWidth || innerWidth, this.canvas.clientHeight || innerHeight]; let dpr = Math.min(devicePixelRatio || 1, this.q.scale); const lim = Math.sqrt((this.q.scale * this.q.scale * 460000) / Math.max(1, css[0] * css[1])); dpr = Math.min(dpr, Math.max(0.75, lim)); this.dpr = dpr;
    this.W = Math.max(64, Math.round(css[0] * dpr)); this.H = Math.max(64, Math.round(css[1] * dpr)); this.gl.setPixelRatio(1); this.gl.setSize(this.W, this.H, false);
    for (const r of [this.rtG, this.rtMain, this.rtR, this.rtRL, ...this.rtB]) { r?.depthTexture?.dispose(); r?.dispose(); }
    const mk = (w: number, h: number, count = 1, depth = false, linear = true, samples = 0) => { const f = linear ? THREE.LinearFilter : THREE.NearestFilter; const r = new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { count, minFilter: f, magFilter: f, depthBuffer: depth || samples > 0, generateMipmaps: false, samples }); if (depth && !samples) r.depthTexture = this.depthTex(r.width, r.height); return r; };
    const W = this.W, H = this.H; this.rtG = mk(W, H, 3, true, false); this.rtMain = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: this.q.msaa, generateMipmaps: false, resolveDepthBuffer: false });
    this.rtR = mk(W / 2, H / 2, 3, true, false); this.rtRL = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, generateMipmaps: false });
    this.rtB = [mk(W / 4, H / 4), mk(W / 4, H / 4), mk(W / 12, H / 12), mk(W / 12, H / 12)];
    const n = this.q.scale >= 2 ? 2048 : 1024; if (!this.rtS || this.rtS.width !== n) { this.rtS?.depthTexture?.dispose(); this.rtS?.dispose(); this.rtS = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }); const d = this.depthTex(n, n); d.minFilter = d.magFilter = THREE.LinearFilter; d.compareFunction = THREE.LessEqualCompare; this.rtS.depthTexture = d;
      // the map must exist before anything samples it, or every world draw is dropped when shadows are off
      this.gl.setRenderTarget(this.rtS); this.gl.clear(true, true, false); this.gl.setRenderTarget(null); }
  }

  // ------------------------------------------------------------------ realm data
  setRealm(r: Realm) {
    this.realm = r; for (const t of [this.tHeight, this.tKind, this.tFire, this.tShade, this.tLamp]) t?.dispose();
    this.hwData = new Float32Array(r.hn * r.hn * 2); this.fireData = new Uint8Array(r.hn * r.hn * 2); this.shadeData = new Uint8Array(r.kn * r.kn * 2); this.lampN = r.interior ? 512 : 1024; this.lampData = new Uint16Array(this.lampN * this.lampN * 4);
    for (let i = 0; i < r.height.length; i++) { this.hwData[i * 2] = r.height[i]; this.hwData[i * 2 + 1] = r.water[i]; this.fireData[i * 2] = r.burnt[i]; this.fireData[i * 2 + 1] = r.flame[i]; }
    this.bakeShade(0, 0, r.kn - 1, r.kn - 1, true); this.lampSet = [...r.lights]; this.bakeLamps(-r.half, -r.half, r.half, r.half);
    this.tHeight = new THREE.DataTexture(this.hwData, r.hn, r.hn, THREE.RGFormat, THREE.FloatType); this.tKind = new THREE.DataTexture(r.kind, r.kn, r.kn, THREE.RedFormat, THREE.UnsignedByteType); this.tFire = new THREE.DataTexture(this.fireData, r.hn, r.hn, THREE.RGFormat, THREE.UnsignedByteType); this.tShade = new THREE.DataTexture(this.shadeData, r.kn, r.kn, THREE.RGFormat, THREE.UnsignedByteType); this.tLamp = new THREE.DataTexture(this.lampData, this.lampN, this.lampN, THREE.RGBAFormat, THREE.HalfFloatType);
    for (const t of [this.tHeight, this.tKind, this.tFire, this.tShade, this.tLamp]) { t.minFilter = t.magFilter = t === this.tShade || t === this.tLamp ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; this.gl.initTexture(t); }
    this.u.tHeight.value = this.tHeight; this.u.tKind.value = this.tKind; this.u.tFire.value = this.tFire; this.u.tShade.value = this.tShade; this.u.tLamp.value = this.tLamp;
    this.u.uWorld.value.set(r.half, r.hs, r.hn, r.kn); this.u.uInterior.value = r.interior ? 1 : 0;
    for (const m of this.terrain) this.scene.remove(m);
    const key = r.interior ? 'i' : 'o'; if (!this.terrainGeo.has(key)) this.terrainGeo.set(key, r.interior ? clipmap(1, 48, 2) : clipmap(2, 64, 5));
    const g = this.terrainGeo.get(key)!; this.terrain = [this.add(this.scene, new THREE.Mesh(g, this.mTerrain)), this.add(this.scene, new THREE.Mesh(g, this.mWater))];
    for (const c of this.chunks.values()) this.dropChunk(c);
    this.chunks.clear(); this.chunkParts.clear(); this.partSlot.clear(); this.treeChunks.clear(); this.dirty = null;
    for (let i = 0; i < r.parts.n; i++) { const k = this.key(r.parts.pos[i * 3], r.parts.pos[i * 3 + 2]); const l = this.chunkParts.get(k); if (l) l.push(i); else this.chunkParts.set(k, [i]); }
    for (let i = 0; i < r.trees.n; i++) { const k = this.key(r.trees.x[i], r.trees.z[i]); const l = this.treeChunks.get(k); if (l) l.push(i); else this.treeChunks.set(k, [i]); }
    this.treeDirty = true;
  }
  private key(x: number, z: number) { return (Math.floor(z / CH) + 200) * 1000 + Math.floor(x / CH) + 200; }

  /** what stands on the ground darkens it, and nothing grows under a roof */
  private bakeShade(x0: number, z0: number, x1: number, z1: number, all = false) {
    const r = this.realm, n = r.kn, H = r.half, D = this.shadeData, p = r.parts; for (let j = z0; j <= z1; j++) D.fill(0, (j * n + x0) * 2, (j * n + x1 + 1) * 2);
    const one = (i: number) => {
      const f = p.flags[i]; if (f & (F.DEAD | F.DEBRIS) || p.shape[i] === SHAPE_ID.cloth) return; const a = i * 3, x = p.pos[a], z = p.pos[a + 2], sx = p.scl[a], sy = p.scl[a + 1], sz = p.scl[a + 2]; if (sx * sz < 0.05) return; const g = r.h(x, z), lo = p.pos[a + 1] - g, hi = lo + sy; const roof = lo > 1.4 && lo < 16 && sx * sz > 3, wall = lo < 0.8 && hi > 0.3, floor = lo < 0.4 && hi > 0.02; if (!roof && !wall && !floor) return;
      const c = Math.cos(p.yaw[i]), s = Math.sin(p.yaw[i]), hx = sx / 2, hz = sz / 2, pad = wall ? 1.7 : 0.5, ex = Math.abs(c) * hx + Math.abs(s) * hz + pad, ez = Math.abs(s) * hx + Math.abs(c) * hz + pad, k = Math.min(1, hi / 1.6);
      for (let j = Math.max(z0, Math.floor(z - ez + H)); j <= Math.min(z1, Math.ceil(z + ez + H)); j++) for (let q = Math.max(x0, Math.floor(x - ex + H)); q <= Math.min(x1, Math.ceil(x + ex + H)); q++) { const dx = q + 0.5 - H - x, dz = j + 0.5 - H - z, lx = Math.abs(dx * c - dz * s) - hx, lz = Math.abs(dx * s + dz * c) - hz, d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)), o = (j * n + q) * 2; if (wall) { const v = d <= 0 ? 1 : Math.max(0, 1 - d / pad) ** 2; D[o] = Math.max(D[o], v * k * 235); } if (d < 0.35 && (roof || floor || wall)) D[o + 1] = Math.max(D[o + 1], roof && !floor ? 215 : 255); }
    };
    if (all) for (let i = 0; i < p.n; i++) one(i); else r.forAll((x0 + x1) / 2 - H, (z0 + z1) / 2 - H, Math.max(x1 - x0, z1 - z0) / 2 + 14, one);
    const T = r.trees, tree = (i: number) => { if (T.state[i] === 2) return; const d = TREE_DIM[TREE_KINDS[T.kind[i]]], R = (T.kind[i] === 8 ? 1 : 2.6) * T.s[i] * (T.kind[i] === 7 ? 4 : 1), tr = d[0] * T.s[i] + 1.1, dead = T.kind[i] === 3 || T.state[i] ? 0.3 : 1; for (let j = Math.max(z0, Math.floor(T.z[i] - R + H)); j <= Math.min(z1, Math.ceil(T.z[i] + R + H)); j++) for (let q = Math.max(x0, Math.floor(T.x[i] - R + H)); q <= Math.min(x1, Math.ceil(T.x[i] + R + H)); q++) { const l = Math.hypot(q + 0.5 - H - T.x[i], j + 0.5 - H - T.z[i]), o = (j * n + q) * 2; D[o] = Math.max(D[o], 105 * dead * Math.max(0, 1 - l / R), 200 * Math.max(0, 1 - l / tr)); } };
    if (all) for (let i = 0; i < T.n; i++) tree(i); else r.forTrees((x0 + x1) / 2 - H, (z0 + z1) / 2 - H, Math.max(x1 - x0, z1 - z0) / 2 + 6, tree);
  }
  /** every lamp of the realm, summed into one map: colour in rgb, height of the light in a */
  private bakeLamps(x0: number, z0: number, x1: number, z1: number) {
    const r = this.realm, n = this.lampN, H = r.half, t = r.size / n, h16 = THREE.DataUtils.toHalfFloat, ax = clamp(Math.floor((x0 + H) / t), 0, n - 1), az = clamp(Math.floor((z0 + H) / t), 0, n - 1), bx = clamp(Math.ceil((x1 + H) / t), 0, n - 1), bz = clamp(Math.ceil((z1 + H) / t), 0, n - 1), w = bx - ax + 1, m = bz - az + 1, acc = new Float32Array(w * m * 5);
    for (const l of this.lampSet) { if (l.x + l.radius < x0 || l.x - l.radius > x1 || l.z + l.radius < z0 || l.z - l.radius > z1) continue; const up = clamp(l.y - r.h(l.x, l.z), 0.4, 6); for (let j = Math.max(az, Math.floor((l.z - l.radius + H) / t)); j <= Math.min(bz, Math.ceil((l.z + l.radius + H) / t)); j++) for (let i = Math.max(ax, Math.floor((l.x - l.radius + H) / t)); i <= Math.min(bx, Math.ceil((l.x + l.radius + H) / t)); i++) { const dx = (i + 0.5) * t - H - l.x, dz = (j + 0.5) * t - H - l.z, q = dx * dx + dz * dz + up * up * 0.5, a = 1 - Math.sqrt(q) / l.radius; if (a <= 0) continue; const k = a * a * l.power * (6.2 / (1 + q * 0.05)), o = ((j - az) * w + i - ax) * 5; acc[o] += l.r * k; acc[o + 1] += l.g * k; acc[o + 2] += l.b * k; acc[o + 3] += l.y * k; acc[o + 4] += k; } }
    for (let j = 0; j < m; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 5, d = ((j + az) * n + i + ax) * 4, k = acc[o + 4]; this.lampData[d] = h16(Math.min(20, acc[o])); this.lampData[d + 1] = h16(Math.min(20, acc[o + 1])); this.lampData[d + 2] = h16(Math.min(20, acc[o + 2])); this.lampData[d + 3] = h16(k > 0 ? acc[o + 3] / k : r.h((i + ax + 0.5) * t - H, (j + az + 0.5) * t - H) + 2); }
    return [ax, az, w, m] as const;
  }
  private refresh() { // slow bookkeeping, a few times a second
    const r = this.realm, gl = this.gl.getContext() as WebGL2RenderingContext;
    if (r.lights.length !== this.lampSet.length) { const now = new Set(r.lights), old = new Set(this.lampSet), ch = [...this.lampSet.filter((l) => !now.has(l)), ...r.lights.filter((l) => !old.has(l))]; this.lampSet = [...r.lights]; for (const l of ch.slice(0, 40)) { const [x, z, w, h] = this.bakeLamps(l.x - l.radius, l.z - l.radius, l.x + l.radius, l.z + l.radius); this.sub(this.tLamp, x, z, w, h, this.lampN, gl.RGBA, gl.HALF_FLOAT, this.lampData, 4); } }
    if (this.dirty) { const n = r.kn, [x0, z0, x1, z1] = this.dirty; this.dirty = null; const a = clamp(Math.floor(x0 + r.half - 3), 0, n - 1), b = clamp(Math.floor(z0 + r.half - 3), 0, n - 1), c = clamp(Math.ceil(x1 + r.half + 3), 0, n - 1), d = clamp(Math.ceil(z1 + r.half + 3), 0, n - 1); this.bakeShade(a, b, c, d); this.sub(this.tShade, a, b, c - a + 1, d - b + 1, n, gl.RG, gl.UNSIGNED_BYTE, this.shadeData, 2); }
  }
  private touch(x: number, z: number, r: number) { const d = this.dirty; if (!d) this.dirty = [x - r, z - r, x + r, z + r]; else { d[0] = Math.min(d[0], x - r); d[1] = Math.min(d[1], z - r); d[2] = Math.max(d[2], x + r); d[3] = Math.max(d[3], z + r); } }

  private sub(t: THREE.DataTexture, x: number, y: number, w: number, h: number, stride: number, fmt: number, type: number, data: Float32Array | Uint8Array | Uint16Array, k: number) {
    const gl = this.gl.getContext() as WebGL2RenderingContext; const p = (this.gl.properties.get(t) as any).__webglTexture; if (!p) return;
    this.gl.state.bindTexture(gl.TEXTURE_2D, p); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, stride);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, fmt, type, data.subarray((y * stride + x) * k)); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  }
  /** Push terrain edits (craters, scorching, new roads) inside a world-space rectangle to the GPU. */
  updateGround(x0: number, z0: number, x1: number, z1: number, what: { height?: boolean; kind?: boolean; fire?: boolean }) {
    const r = this.realm, gl = this.gl.getContext() as WebGL2RenderingContext, n = r.hn;
    if (what.height || what.fire) {
      const ax = clamp(Math.floor((x0 + r.half) / r.hs), 0, n - 1), az = clamp(Math.floor((z0 + r.half) / r.hs), 0, n - 1), bx = clamp(Math.ceil((x1 + r.half) / r.hs), 0, n - 1), bz = clamp(Math.ceil((z1 + r.half) / r.hs), 0, n - 1);
      for (let j = az; j <= bz; j++) for (let i = ax; i <= bx; i++) { const k = j * n + i; if (what.height) { this.hwData[k * 2] = r.height[k]; this.hwData[k * 2 + 1] = r.water[k]; } if (what.fire) { this.fireData[k * 2] = r.burnt[k]; this.fireData[k * 2 + 1] = r.flame[k]; } }
      if (what.height) this.sub(this.tHeight, ax, az, bx - ax + 1, bz - az + 1, n, gl.RG, gl.FLOAT, this.hwData, 2);
      if (what.fire) this.sub(this.tFire, ax, az, bx - ax + 1, bz - az + 1, n, gl.RG, gl.UNSIGNED_BYTE, this.fireData, 2);
    }
    if (what.height) for (const c of this.chunks.values()) if (c.dress && c.cx + CH / 2 > x0 && c.cx - CH / 2 < x1 && c.cz + CH / 2 > z0 && c.cz - CH / 2 < z1) this.dropDress(c);
    if (what.kind) { const m = r.kn, ax = clamp(Math.floor(x0 + r.half), 0, m - 1), az = clamp(Math.floor(z0 + r.half), 0, m - 1), bx = clamp(Math.ceil(x1 + r.half), 0, m - 1), bz = clamp(Math.ceil(z1 + r.half), 0, m - 1); this.sub(this.tKind, ax, az, bx - ax + 1, bz - az + 1, m, gl.RED, gl.UNSIGNED_BYTE, r.kind, 1); }
  }

  // ------------------------------------------------------------------ static part chunks
  private dropChunk(c: Chunk) { for (const m of c.meshes) { this.scene.remove(m.mesh); m.geo.dispose(); } for (const i of c.ids) this.partSlot.delete(i); this.dropDress(c); }
  private dropDress(c: Chunk) { if (c.dress) { this.solidStrokes.remove(c.dress.mesh); c.dress.geo.dispose(); c.dress = undefined; } }
  private buildDress(c: Chunk) {
    const b = this.realm.interior ? null : biomeWeights(c.cx, c.cz), snow = b ? b.mountain * smooth(38, 54, this.realm.h(c.cx, c.cz)) : 0; const d = dressChunk(this.realm, c.ids, c.cx, c.cz, CH, b ? (1 - b.desert) * (1 - b.ash) * (1 - snow * 0.6) : 0.4, snow);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.strip3.p); g.setIndex(this.strip3.i); g.setAttribute('iA', new THREE.InstancedBufferAttribute(d.a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(d.b, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(d.c, 4, true)); g.setAttribute('iN', new THREE.InstancedBufferAttribute(d.n, 4, true)); g.instanceCount = d.count;
    const mesh = this.add(this.solidStrokes, new THREE.Mesh(g, this.mDress)), o: NonNullable<Chunk['dress']> = { d, mesh, geo: g, k: 1 }; mesh.onBeforeRender = () => { const u = this.mDress.uniforms; u.uOrg.value.set(...d.org); u.uWk.value = o.k; this.mDress.uniformsNeedUpdate = true; }; c.dress = o;
  }
  private buildChunk(k: number): Chunk {
    const p = this.realm.parts, ids = (this.chunkParts.get(k) ?? []).filter((i) => !(p.flags[i] & F.DEAD));
    const c: Chunk = { cx: ((k % 1000) - 200 + 0.5) * CH, cz: (Math.floor(k / 1000) - 200 + 0.5) * CH, meshes: [], ids }; const by: number[][] = SHAPES.map(() => []); for (const i of ids) by[p.shape[i]].push(i);
    by.forEach((list, sh) => {
      if (!list.length) return;
      const size = (i: number) => Math.max(p.scl[i * 3], p.scl[i * 3 + 1], p.scl[i * 3 + 2]); list.sort((a, b) => size(b) - size(a));
      const n = list.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.shapes[sh].attributes.position); g.setAttribute('normal', this.shapes[sh].attributes.normal);
      const pos = new Float32Array(n * 3), scl = new Float32Array(n * 3), qt = new Float32Array(n * 4), col = new Uint8Array(n * 4), meta = new Float32Array(n * 2);
      list.forEach((i, s) => { for (let a = 0; a < 3; a++) { pos[s * 3 + a] = p.pos[i * 3 + a]; scl[s * 3 + a] = p.scl[i * 3 + a]; } for (let a = 0; a < 4; a++) { qt[s * 4 + a] = p.quat[i * 4 + a]; col[s * 4 + a] = p.col[i * 4 + a]; } meta[s * 2] = p.bld[i]; meta[s * 2 + 1] = (p.flags[i] & 127) | (sh << 10); this.partSlot.set(i, { geo: g, slot: s }); });
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('iScl', new THREE.InstancedBufferAttribute(scl, 3)); g.setAttribute('iQuat', new THREE.InstancedBufferAttribute(qt, 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 4, true)); g.setAttribute('iMeta', new THREE.InstancedBufferAttribute(meta, 2)); g.instanceCount = n;
      let n1 = 0, n2 = 0; for (const i of list) { const s = size(i); if (s > 1.3) n1++; if (s > 4) n2++; }
      c.meshes.push({ mesh: this.add(this.scene, new THREE.Mesh(g, sh === SHAPE_ID.cloth ? this.mCloth : this.mPart)), geo: g, n, n1, n2 });
    });
    return c;
  }
  /** A part died: hide it and everything that grew on it, without rebuilding the chunk. */
  hidePart(i: number) {
    const p = this.realm.parts, x = p.pos[i * 3], z = p.pos[i * 3 + 2]; this.touch(x, z, Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 1); const s = this.partSlot.get(i); if (!s) return;
    const a = s.geo.attributes.iScl as THREE.InstancedBufferAttribute; (a.array as Float32Array).fill(0, s.slot * 3, s.slot * 3 + 3); a.addUpdateRange(s.slot * 3, 3); a.needsUpdate = true;
    const d = this.chunks.get(this.key(x, z))?.dress; if (d) { let hit = false; for (let k = 0; k < d.d.count; k++) if (d.d.part[k] === i) { d.d.a[k * 4 + 3] = 0; hit = true; } if (hit) d.geo.attributes.iA.needsUpdate = true; }
  }
  /** A part was rebuilt. */
  showPart(i: number) { const p = this.realm.parts, x = p.pos[i * 3], z = p.pos[i * 3 + 2], c = this.chunks.get(this.key(x, z)); this.touch(x, z, Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 1); const s = this.partSlot.get(i); if (!s) { if (c) { this.dropChunk(c); this.chunks.delete(this.key(x, z)); } return; } const a = s.geo.attributes.iScl as THREE.InstancedBufferAttribute; (a.array as Float32Array).set(p.scl.subarray(i * 3, i * 3 + 3), s.slot * 3); a.addUpdateRange(s.slot * 3, 3); a.needsUpdate = true; if (c) this.dropDress(c); }
  /** Blacken a part (burning building). */
  charPart(i: number) {
    const s = this.partSlot.get(i); const p = this.realm.parts; for (let c = 0; c < 3; c++) p.col[i * 4 + c] *= 0.35; if (!s) return; const a = s.geo.attributes.iCol as THREE.InstancedBufferAttribute; for (let c = 0; c < 3; c++) (a.array as Uint8Array)[s.slot * 4 + c] = p.col[i * 4 + c]; a.addUpdateRange(s.slot * 4, 4); a.needsUpdate = true;
    const d = this.chunks.get(this.key(p.pos[i * 3], p.pos[i * 3 + 2]))?.dress; if (d) { let hit = false; for (let k = 0; k < d.d.count; k++) if (d.d.part[k] === i) { if (k % 3) d.d.a[k * 4 + 3] = 0; else for (let c = 0; c < 3; c++) d.d.c[k * 4 + c] *= 0.3; hit = true; } if (hit) { d.geo.attributes.iA.needsUpdate = true; d.geo.attributes.iC.needsUpdate = true; } }
  }
  /** New parts were appended to the realm at runtime (construction). */
  addedParts(from: number) { const p = this.realm.parts, touched = new Set<number>(); for (let i = from; i < p.n; i++) { const x = p.pos[i * 3], z = p.pos[i * 3 + 2], k = this.key(x, z); const l = this.chunkParts.get(k); if (l) l.push(i); else this.chunkParts.set(k, [i]); touched.add(k); this.touch(x, z, Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 1); } for (const k of touched) { const c = this.chunks.get(k); if (c) { this.dropChunk(c); this.chunks.delete(k); } } }
  treesChanged() { this.treeDirty = true; }

  private stream(cx: number, cz: number) {
    const far = this.realm.interior ? 90 : this.q.far, R = Math.ceil(far / CH), bx = Math.floor(cx / CH), bz = Math.floor(cz / CH); let built = 0;
    for (let ring = 0; ring <= R && built < 3; ring++) for (let j = -ring; j <= ring && built < 3; j++) for (let i = -ring; i <= ring && built < 3; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue; const k = (bz + j + 200) * 1000 + bx + i + 200; if (this.chunks.has(k) || (!this.chunkParts.has(k) && ring > 3)) continue;
      this.chunks.set(k, this.buildChunk(k)); if (ring > 2 && !this.eager) built++;
    }
    for (const [k, c] of this.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > far + CH * 2) { this.dropChunk(c); this.chunks.delete(k); }
    const reach = clamp(this.cam.dist * 2.1, 56, this.eager ? 190 : 100); let best: Chunk | null = null, bd = reach;
    for (const c of this.chunks.values()) { const d = Math.max(0, hypot2(c.cx - cx, c.cz - cz) - CH * 0.55); if (!c.dress && d < bd) { if (this.eager) this.buildDress(c); else { bd = d; best = c; } } else if (c.dress && d > reach + 40) this.dropDress(c); }
    if (best && (bd < 20 || this.tick % 3 === 0)) this.buildDress(best);
    if (this.treeDirty || hypot2(cx - this.lastTree.x, cz - this.lastTree.z) > 10) {
      this.treeDirty = false; this.lastTree = { x: cx, z: cz }; const T = this.realm.trees, TR = Math.min(far, 280), r2 = Math.ceil(600 / CH), l: [number, number][] = [];
      for (let j = -r2; j <= r2; j++) for (let i = -r2; i <= r2; i++) { const q = this.treeChunks.get((bz + j + 200) * 1000 + bx + i + 200); if (q) for (const t of q) if (T.state[t] !== 2) { const d = hypot2(T.x[t] - cx, T.z[t] - cz); if (d < (T.kind[t] === 7 ? 600 : TR)) l.push([d, t]); } }
      this.nearTrees = l.sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    }
  }
  /** choose which trees are drawn, and how finely */
  private layTrees(shadowR: number) {
    const T = this.realm.trees, D = this.treeData, c = this.u.uFocus.value as THREE.Vector3, cp = this.camPos, sph = new THREE.Sphere(); const lists: number[][][] = this.kinds.map((v) => v.flatMap(() => [[], [], []] as number[][])); const q = this.q.detail, n0 = 40 * (0.6 + 0.4 * q), n1 = 105 * (0.5 + 0.5 * q);
    for (const v of this.kinds) for (const k of v) for (const s of k.solid) s.geo.instanceCount = 0;
    for (const t of this.nearTrees) {
      const kd = T.kind[t], vs = this.kinds[kd], v = Math.floor(((Math.sin(t * 12.9898) * 43758.5453) % 1 + 1) % 1 * vs.length) % vs.length, k = vs[v], s = T.s[t]; sph.center.set(T.x[t], T.y[t] + k.top * s * 0.5, T.z[t]); sph.radius = Math.hypot(k.rad, k.top * 0.5) * s; const vis = this.frustum.intersectsSphere(sph), d = Math.hypot(T.x[t] - cp.x, T.y[t] + 3 - cp.y, T.z[t] - cp.z) / Math.max(0.7, Math.sqrt(s)) / (kd === 7 ? 2.2 : 1), near = hypot2(T.x[t] - c.x, T.z[t] - c.z) < shadowR; if (!vis && !near) continue;
      const so = k.solid[d < n0 * 1.2 ? 0 : 1], n = so.geo.instanceCount; if (n < so.max) { so.a[n * 4] = T.x[t]; so.a[n * 4 + 1] = T.y[t]; so.a[n * 4 + 2] = T.z[t]; so.a[n * 4 + 3] = s; so.b[n * 2] = T.yaw[t]; so.b[n * 2 + 1] = T.state[t]; so.geo.instanceCount = n + 1; } if (vis) lists[kd][v * 3 + (d < n0 ? 0 : d < n1 ? 1 : 2)].push(t);
    }
    let at = 0, leaves = 0; this.kinds.forEach((vs, kd) => vs.forEach((k, v) => {
      for (const s of k.solid) { const n = s.geo.instanceCount; s.mesh.visible = n > 0; if (n) for (const [nm, w] of [['iTree', 4], ['iTree2', 2]] as const) { const a = s.geo.attributes[nm] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, n * w); a.needsUpdate = true; } }
      for (let l = 0; l < 3; l++) { const m = k.leaf[l], L = lists[kd][v * 3 + l]; const n = Math.min(L.length, 4096 - at), per = Math.max(24, Math.round(k.n * LOD[l][0] * (l ? 1 : 0.55 + 0.45 * q))); m.visible = n > 0; m.userData.on = n > 0; if (!n) continue; for (let i = 0; i < n; i++) { const t = L[i], o = (at + i) * 8; D[o] = T.x[t]; D[o + 1] = T.y[t]; D[o + 2] = T.z[t]; D[o + 3] = T.s[t]; D[o + 4] = T.yaw[t]; D[o + 5] = T.state[t]; D[o + 6] = ((t * 0.618034) % 1); } m.userData.leaf.set(k.first, per, k.n, at); (m.geometry as THREE.InstancedBufferGeometry).instanceCount = per * n; at += n; leaves += per * n; }
    })); this.tTree.needsUpdate = true; this.stats.leaves = leaves;
  }
  private cull(maxD: number, shadow = false) {
    const c0 = this.u.uFocus.value as THREE.Vector3, sph = new THREE.Sphere(); let ds = 0;
    for (const c of this.chunks.values()) {
      const d = Math.max(0, hypot2(c.cx - c0.x, c.cz - c0.z) - CH * 0.7); sph.center.set(c.cx, c0.y + 6, c.cz); sph.radius = CH * 0.71 + 26; const vis = d < maxD && (shadow || this.frustum.intersectsSphere(sph));
      for (const m of c.meshes) { const n = d < 70 ? m.n : d < 170 ? m.n1 : m.n2; m.mesh.visible = vis && n > 0; m.geo.instanceCount = n; }
      if (c.dress && !shadow) { const D = c.dress, e = Math.hypot(d, this.cam.dist * 0.8), f = (e < 30 ? 1 : e < 48 ? 0.62 : e < 75 ? 0.36 : 0.2) * (0.35 + 0.65 * this.q.detail); D.geo.instanceCount = Math.round(D.d.count * f); D.k = 0.94 / Math.sqrt(f) + 0.06; D.mesh.visible = vis && d < 200; if (D.mesh.visible) ds += D.geo.instanceCount; }
    }
    if (!shadow) this.stats.dress = ds;
  }

  // ------------------------------------------------------------------ camera
  private setupCamera(time: number) {
    const c = this.cam, sh = this.fx.shake, cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    this.fwd.set(-Math.sin(c.yaw) * cp, -sp, -Math.cos(c.yaw) * cp); this.right.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); this.up.crossVectors(this.right, this.fwd);
    const f = new THREE.Vector3(c.x, c.y, c.z); if (sh > 0) f.addScaledVector(this.right, Math.sin(time * 71) * sh * 0.5).addScaledVector(this.up, Math.cos(time * 57) * sh * 0.5);
    this.camPos.copy(f).addScaledVector(this.fwd, -c.dist);
  }
  private lookMatrix(out: THREE.Matrix4, p: THREE.Vector3) { const r = this.right, u = this.up, f = this.fwd; out.set(r.x, r.y, r.z, -r.dot(p), u.x, u.y, u.z, -u.dot(p), -f.x, -f.y, -f.z, f.dot(p), 0, 0, 0, 1); }

  /** Project a world point to CSS pixels. Returns null if behind the camera. */
  project(x: number, y: number, z: number): { x: number; y: number; w: number } | null {
    const v = new THREE.Vector4(x, y, z, 1).applyMatrix4(this.vp); if (v.w < 0.1) return null;
    return { x: (v.x / v.w * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - v.y / v.w * 0.5) * this.canvas.clientHeight, w: v.w };
  }
  /** Ground point under a CSS pixel. */
  pick(px: number, py: number, groundY: number): THREE.Vector3 | null {
    const n = new THREE.Vector3((px / this.canvas.clientWidth) * 2 - 1, 1 - (py / this.canvas.clientHeight) * 2, 0.5).applyMatrix4(this.vp.clone().invert());
    const d = n.sub(this.camPos).normalize(); if (d.y > -0.02) return null; return this.camPos.clone().addScaledVector(d, (groundY - this.camPos.y) / d.y);
  }

  private draw(scene: THREE.Scene, rt: THREE.WebGLRenderTarget | null) { this.gl.setRenderTarget(rt); this.gl.setClearColor(0x000000, 0); this.gl.clear(true, true, false); this.gl.render(scene, this.dummy); }
  private quad(m: THREE.RawShaderMaterial, rt: THREE.WebGLRenderTarget | null) { this.fsMesh.material = m; this.gl.setRenderTarget(rt); this.gl.render(this.fs, this.dummy); }
  private blur(src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, x: number, y: number, th = 0) { const u = this.mBloom.uniforms; u.t.value = src.texture; u.uDir.value.set(x, y); u.uThresh.value = th; this.quad(this.mBloom, dst); }

  // ------------------------------------------------------------------ frame
  render(time: number, env: Env, lights: PLight[], o: { player?: { x: number; y: number; z: number }; inside: number; pushers: { x: number; y: number; z: number; r: number }[]; reflectY: number | null }) {
    this.gl.info.reset(); this.tick++;
    const u = this.u, c = this.cam, r = this.realm; this.setupCamera(time);
    u.uTime.value = time % 3600; u.uFocus.value.set(c.x, c.y, c.z); u.uWind.value.copy(env.wind); u.uNight.value = env.night;
    u.uSunDir.value.copy(env.sunDir); u.uSunCol.value.copy(env.sunCol); u.uMoonDir.value.copy(env.moonDir); u.uAmbSky.value.copy(env.ambSky); u.uAmbGround.value.copy(env.ambGround); u.uFog.value.copy(env.fog); u.uFogSun.value.copy(env.fogSun); u.uStars.value = env.stars; u.uWetness.value = env.wet;
    u.uInside.value = o.inside; u.uCutY.value = o.player ? o.player.y + 1.25 : 1e9; if (o.player) u.uPlayer.value.set(o.player.x, o.player.y, o.player.z, 2.6); else u.uPlayer.value.w = 0;
    u.uRain.value.set(env.rain, env.precip, 0, 0); for (let i = 0; i < 8; i++) { const p = o.pushers[i]; if (p) u.uPush.value[i].set(p.x, p.z, p.y, p.r); else u.uPush.value[i].w = 0; }
    if (r.interior) u.uBiome.value.set(0.45, 0, 0, 0); else { const b = biomeWeights(c.x, c.z), sn = b.mountain * smooth(38, 54, c.y); u.uBiome.value.set((1 - b.desert) * (1 - b.ash) * (1 - sn * 0.6), sn, b.desert, b.swamp); }
    const day = 1 - env.night; u.uExp.value = r.interior ? 1.45 : 1.45 + 0.12 * day; u.uMist.value = r.interior ? 0.25 : clamp(0.15 + env.night * 0.35 + u.uBiome.value.w * 0.9 + env.wet * 0.4 + (day > 0 && day < 1 ? 0.35 : 0), 0, 1) * (1 - u.uBiome.value.z); u.uLampK.value = r.interior ? 1 : smooth(0.12, 0.8, env.night);
    this.pickLights(lights, r.interior || env.night > 0.35); if (this.tick % 20 === 1) this.refresh();

    const near = c.dist > 40 ? 1.5 : 0.5, farP = 1500, asp = this.W / this.H, th = Math.tan(c.fov / 2); u.uNF.value.set(near, farP, Math.max(1, Math.round(this.dpr * 0.55)), Math.max(0, Math.log2(TILE_H / (this.q.cell * this.dpr)) - 0.35));
    this.proj.makePerspective(-near * th * asp, near * th * asp, near * th, -near * th, near, farP); this.lookMatrix(this.view, this.camPos); this.vp.multiplyMatrices(this.proj, this.view);
    const px = (2 * th) / this.H; const setPx = (k: number) => u.uPx.value.set(px * k, px * this.q.cell * this.dpr, this.W / k, this.H / k); setPx(1);
    const rays = (m: number) => { const f = this.fwd, ri = this.right, up = this.up, a = th * asp; u.uRay0.value.set(f.x - ri.x * a - up.x * th, m * (f.y - ri.y * a - up.y * th), f.z - ri.z * a - up.z * th); u.uRayX.value.set(ri.x * 2 * a, m * ri.y * 2 * a, ri.z * 2 * a); u.uRayY.value.set(up.x * 2 * th, m * up.y * 2 * th, up.z * 2 * th); };

    this.stream(c.x, c.z); const step = r.interior ? 2 : 32; u.uGrid.value.set(Math.round(c.x / step) * step, Math.round(c.z / step) * step);
    this.dyn.flush(); this.ghosts.flush(); this.hair.flush(); this.ribbons.flush(); this.particles.flush(); this.layGrass(); this.frustum.setFromProjectionMatrix(this.vp); const sOn = env.shadow && this.q.shadows, R = clamp(c.dist * 1.75, 30, 150); this.layTrees(sOn ? R + 6 : 0);

    // 1. shadows
    u.uShadowOn.value = sOn ? 1 : 0;
    if (sOn) {
      const z = env.sunDir, sx = new THREE.Vector3(0, 1, 0).cross(z).normalize(), sy = new THREE.Vector3().crossVectors(z, sx), tx = (2 * R) / this.rtS.width;
      const f = new THREE.Vector3(c.x, c.y, c.z).addScaledVector(new THREE.Vector3(this.fwd.x, 0, this.fwd.z), c.dist * 0.35); const fx = Math.round(f.dot(sx) / tx) * tx, fy = Math.round(f.dot(sy) / tx) * tx, fz = f.dot(z);
      const v = new THREE.Matrix4().set(sx.x, sx.y, sx.z, -fx, sy.x, sy.y, sy.z, -fy, z.x, z.y, z.z, -fz, 0, 0, 0, 1), pr = new THREE.Matrix4().makeOrthographic(-R, R, R, -R, -160, 160);
      u.uShadowVP.value.multiplyMatrices(pr, v); u.uVP.value.copy(u.uShadowVP.value); u.uPass.value = 1; u.uClip.value.w = 0; u.tShadow.value = null; u.uCam.value.copy(this.camPos); this.cull(R + 20, true); this.draw(this.scene, this.rtS);
    }
    u.tShadow.value = this.rtS.depthTexture;

    // 2. mirrored world for the nearest water plane
    const refl = this.q.reflections && o.reflectY !== null; u.uReflY.value.set(o.reflectY ?? 0, refl ? 1 : 0, env.rain * (env.precip < 0.5 ? 1 : 0), 0);
    if (refl) {
      const L = o.reflectY!, M = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * L, 0, 0, 1, 0, 0, 0, 0, 1), rvp = new THREE.Matrix4().multiplyMatrices(this.vp, M);
      u.uVP.value.copy(rvp); u.uPass.value = 2; u.uClip.value.set(0, L - 0.04, 0, 1); u.uCam.value.copy(this.camPos); u.uCam.value.y = 2 * L - this.camPos.y; u.tRefl.value = null; setPx(2); rays(-1);
      this.frustum.setFromProjectionMatrix(this.vp); this.cull(120); this.setG(null); this.terrain[1].visible = false; this.draw(this.scene, this.rtR); this.terrain[1].visible = true;
      this.setG(this.rtR); for (const g of this.grass) g.visible = false; this.airStrokes.visible = true; this.rain.visible = false; this.halos.mesh.visible = true; this.draw(this.paint, this.rtRL); u.uClip.value.w = 0;
    }
    u.tRefl.value = this.rtRL.texture; u.uClip.value.w = 0; setPx(1); rays(1);

    // 3. the world, lit and woven, with every stroke on top
    u.uVP.value.copy(this.vp); u.uPass.value = 0; u.uCam.value.copy(this.camPos); this.frustum.setFromProjectionMatrix(this.vp); this.cull(this.q.far); this.setG(null); this.draw(this.scene, this.rtG);
    this.setG(this.rtG); for (const g of this.grass) g.visible = g.userData.on; this.rain.visible = env.rain > 0.01; this.draw(this.paint, this.rtMain);

    // 4. bloom and grading
    const [b0, b1, b2, b3] = this.rtB; this.blur(this.rtMain, b0, 1, 0, 0.72); this.blur(b0, b1, 0, 1); this.blur(b1, b2, 1.4, 0); this.blur(b2, b3, 0, 1); this.blur(b3, b2, 1, 0); this.blur(b2, b3, 0, 1);
    const fu = this.mFinal.uniforms; fu.tMain.value = this.rtMain.texture; fu.tB1.value = b1.texture; fu.tB2.value = b3.texture; fu.uFx.value.set(0.55, this.fx.hurt, this.fx.desat, this.fx.flash); fu.uFlashCol.value.copy(this.fx.flashCol); this.quad(this.mFinal, null);
    this.stats.calls = this.gl.info.render.calls; this.stats.tris = this.gl.info.render.triangles; this.setG(null); this.dyn.begin(); this.ghosts.begin(); this.hair.begin();
  }
  private setG(rt: THREE.WebGLRenderTarget | null) { this.u.g0.value = rt?.textures[0] ?? null; this.u.g1.value = rt?.textures[1] ?? null; this.u.g2.value = rt?.textures[2] ?? null; this.u.gD.value = rt?.depthTexture ?? null; }
  private layGrass() {
    const c = this.cam, d = c.dist, ga = this.q.grass; const s0 = d < 12 ? 0.085 : d < 18 ? 0.115 : d < 28 ? 0.16 : d < 45 ? 0.28 : 0.5;
    const N = 210, k = Math.sqrt(Math.max(0.05, ga)); const reach = Math.min(1.6, 1 / Math.tan(Math.max(0.35, c.pitch)));
    this.u.uGCenter.value.set(c.x + this.fwd.x * d * 0.18 * reach, c.z + this.fwd.z * d * 0.18 * reach); this.u.uGrassOn.value = 1; let cut = 0;
    this.grass.forEach((m, i) => { const s = (s0 * [1, 2.1, 5][i]) / k, n = Math.round(N * [1, 0.9, 0.8][i]); (m.material as THREE.RawShaderMaterial).uniforms.uRing.value.set(s, n, cut); cut = s * n * 0.5; (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n * n; m.userData.on = m.visible = ga > 0.05; });
  }
  private pickLights(ls: PLight[], dark: boolean) {
    const c = this.cam; const s = ls.map((l) => { const d = Math.hypot(l.x - c.x, l.z - c.z), free = !l.fixed && !('part' in l); return { l, d, free, k: ((l.power * l.radius) / (6 + d * d * 0.05)) * (free ? 4 : 1) }; }).filter((e) => e.d < e.l.radius + 60 + c.dist).sort((a, b) => b.k - a.k); const n = Math.min(S.MAXL, s.length);
    for (let i = 0; i < n; i++) { const { l, free } = s[i]; this.u.uLP.value[i].set(l.x, l.y, l.z, l.radius); this.u.uLC.value[i].set(l.r * l.power, l.g * l.power, l.b * l.power, free || !dark ? 1 : 0); }
    this.u.uLN.value = n; this.litCount = n; this.halos.begin(); for (const e of s) this.halos.push(e.l.x, e.l.y, e.l.z, 0.9 + e.l.radius * 0.16, e.l.r, e.l.g, e.l.b, Math.min(1.6, e.l.power) * (dark ? 0.8 : 0.35)); this.halos.flush();
  }
  get lightCount() { return this.litCount; }
}
void NOWATER;

// ====================================================================== strokes that move: hair, fur, beards, hems, feathers
export class HairBatch {
  static MAX = 24000; private a = new Float32Array(HairBatch.MAX * 4); private b = new Float32Array(HairBatch.MAX * 4); private c = new Uint8Array(HairBatch.MAX * 4); private n = new Int8Array(HairBatch.MAX * 4); k = 0; mesh: THREE.Mesh;
  constructor(private geo: THREE.InstancedBufferGeometry, mat: THREE.Material, scene: THREE.Object3D) { const at = (n: string, d: any, norm: boolean) => geo.setAttribute(n, new THREE.InstancedBufferAttribute(d, 4, norm).setUsage(THREE.DynamicDrawUsage)); at('iA', this.a, false); at('iB', this.b, false); at('iC', this.c, true); at('iN', this.n, true); geo.instanceCount = 0; this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh); }
  begin() { this.k = 0; }
  /** root, direction (full length), width, colour, normal. prof 0 blade 1 line 2 leaf 3 straw */
  push(x: number, y: number, z: number, dx: number, dy: number, dz: number, w: number, col: number, nx: number, ny: number, nz: number, prof = 0, flex = 0, rnd = 0.5, em = 0) { const i = this.k * 4; if (this.k >= HairBatch.MAX) return; this.k++; this.a[i] = x; this.a[i + 1] = y; this.a[i + 2] = z; this.a[i + 3] = w; this.b[i] = dx; this.b[i + 1] = dy; this.b[i + 2] = dz; this.b[i + 3] = prof | (Math.round(clamp(flex, 0, 1) * 15) << 2); this.c[i] = (col >> 16) & 255; this.c[i + 1] = (col >> 8) & 255; this.c[i + 2] = col & 255; this.c[i + 3] = em * 255; const l = 127 / (Math.hypot(nx, ny, nz) || 1); this.n[i] = nx * l; this.n[i + 1] = ny * l; this.n[i + 2] = nz * l; this.n[i + 3] = (rnd * 2 - 1) * 127; }
  flush() { this.geo.instanceCount = this.k; this.mesh.visible = this.k > 0; if (this.k) for (const n of ['iA', 'iB', 'iC', 'iN']) { const a = this.geo.attributes[n] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.k * 4); a.needsUpdate = true; } }
}
export class HaloBatch {
  private p = new Float32Array(200 * 4); private c = new Float32Array(200 * 4); private n = 0; mesh: THREE.Mesh;
  constructor(private geo: THREE.InstancedBufferGeometry, mat: THREE.Material, scene: THREE.Object3D) { geo.setAttribute('hP', new THREE.InstancedBufferAttribute(this.p, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('hC', new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); geo.instanceCount = 0; this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh); }
  begin() { this.n = 0; } push(x: number, y: number, z: number, s: number, r: number, g: number, b: number, k: number) { if (this.n >= 200) return; this.p.set([x, y, z, s], this.n * 4); this.c.set([r, g, b, k], this.n++ * 4); } flush() { this.geo.instanceCount = this.n; for (const k of ['hP', 'hC']) this.geo.attributes[k].needsUpdate = true; }
}

// ====================================================================== dynamic instanced parts (characters, debris, projectiles)
export class DynBatch {
  private b: { geo: THREE.InstancedBufferGeometry; mesh: THREE.Mesh; pos: Float32Array; scl: Float32Array; qt: Float32Array; col: Uint8Array; meta: Float32Array; n: number }[] = [];
  constructor(shapes: THREE.BufferGeometry[], mat: THREE.Material, scene: THREE.Object3D, private flag: number, cap = 1600) {
    shapes.forEach((s, i) => {
      const C = i === SHAPE_ID.limb ? cap * 2 : i === SHAPE_ID.box || i === SHAPE_ID.taper || i === SHAPE_ID.sphere || i === SHAPE_ID.cyl || i === SHAPE_ID.cone || i === SHAPE_ID.torso ? cap : 256;
      const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', s.attributes.position); geo.setAttribute('normal', s.attributes.normal);
      const e = { geo, mesh: new THREE.Mesh(geo, mat), pos: new Float32Array(C * 3), scl: new Float32Array(C * 3), qt: new Float32Array(C * 4), col: new Uint8Array(C * 4), meta: new Float32Array(C * 2), n: 0 };
      const at = (n: string, a: any, k: number, norm = false) => geo.setAttribute(n, new THREE.InstancedBufferAttribute(a, k, norm).setUsage(THREE.DynamicDrawUsage));
      at('iPos', e.pos, 3); at('iScl', e.scl, 3); at('iQuat', e.qt, 4); at('iCol', e.col, 4, true); at('iMeta', e.meta, 2); geo.instanceCount = 0; e.mesh.frustumCulled = false; e.mesh.matrixAutoUpdate = false; scene.add(e.mesh); this.b.push(e);
    });
  }
  begin() { for (const e of this.b) e.n = 0; }
  /** centre-of-base position, size, quaternion, colour, material id. id = outline id (or ghost alpha). */
  push(shape: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, qx: number, qy: number, qz: number, qw: number, color: number, mat: number, id = 0, flags = 0) {
    const e = this.b[shape], i = e.n; if (i * 2 >= e.meta.length) return; e.n++;
    e.pos[i * 3] = x; e.pos[i * 3 + 1] = y; e.pos[i * 3 + 2] = z; e.scl[i * 3] = sx; e.scl[i * 3 + 1] = sy; e.scl[i * 3 + 2] = sz; e.qt[i * 4] = qx; e.qt[i * 4 + 1] = qy; e.qt[i * 4 + 2] = qz; e.qt[i * 4 + 3] = qw;
    e.col[i * 4] = (color >> 16) & 255; e.col[i * 4 + 1] = (color >> 8) & 255; e.col[i * 4 + 2] = color & 255; e.col[i * 4 + 3] = mat; e.meta[i * 2] = id; e.meta[i * 2 + 1] = flags | this.flag | (shape << 10);
  }
  flush() { for (const e of this.b) { e.geo.instanceCount = e.n; e.mesh.visible = e.n > 0; if (!e.n) continue; for (const [k, s] of [['iPos', 3], ['iScl', 3], ['iQuat', 4], ['iCol', 4], ['iMeta', 2]] as const) { const a = e.geo.attributes[k] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, e.n * s); a.needsUpdate = true; } } }
}

// ====================================================================== particles
export interface PSpawn { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life?: number; size?: number; color?: number; glyph?: number; grav?: number; drag?: number; streak?: number; alpha?: number; grow?: number; bright?: number }
export class ParticleSystem {
  static MAX = 1800;
  private p = new Float32Array(ParticleSystem.MAX * 16); private head = 0; private a = new Float32Array(ParticleSystem.MAX * 4); private b = new Float32Array(ParticleSystem.MAX * 4); private c = new Float32Array(ParticleSystem.MAX * 4); private geo = new THREE.InstancedBufferGeometry(); private n = 0;
  constructor(mat: THREE.Material, scene: THREE.Object3D) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 2, 1, 3]);
    for (const [k, v] of [['pA', this.a], ['pB', this.b], ['pC', this.c]] as const) this.geo.setAttribute(k, new THREE.InstancedBufferAttribute(v, 4).setUsage(THREE.DynamicDrawUsage)); this.geo.instanceCount = 0;
    const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m);
  }
  spawn(s: PSpawn) {
    const i = this.head * 16; this.head = (this.head + 1) % ParticleSystem.MAX; const c = s.color ?? 0xffa040, k = (s.bright ?? 1) / 255, L = s.life ?? 1;
    this.p.set([s.x, s.y, s.z, s.vx ?? 0, s.vy ?? 0, s.vz ?? 0, L, L, s.size ?? 0.15, ((c >> 16) & 255) * k, ((c >> 8) & 255) * k, (c & 255) * k, s.glyph ?? -1, s.grav ?? 0, s.drag ?? 0, s.streak ?? (s.glyph === undefined ? 0.06 : 0)], i); this.al[this.head] = s.alpha ?? 1; this.gr[this.head] = s.grow ?? 0;
  }
  private al = new Float32Array(ParticleSystem.MAX); private gr = new Float32Array(ParticleSystem.MAX);
  update(dt: number, floor?: (x: number, z: number) => number) {
    const p = this.p; let n = 0;
    for (let q = 0; q < ParticleSystem.MAX; q++) { const i = q * 16; if (p[i + 6] <= 0) continue; p[i + 6] -= dt; if (p[i + 6] <= 0) continue;
      p[i + 4] -= p[i + 13] * dt; const d = Math.exp(-p[i + 14] * dt); p[i + 3] *= d; p[i + 4] *= d; p[i + 5] *= d; p[i] += p[i + 3] * dt; p[i + 1] += p[i + 4] * dt; p[i + 2] += p[i + 5] * dt;
      if (p[i + 13] > 1 && floor) { const g = floor(p[i], p[i + 2]) + 0.05; if (p[i + 1] < g) { p[i + 1] = g; p[i + 4] *= -0.35; p[i + 3] *= 0.6; p[i + 5] *= 0.6; } }
      const t = p[i + 6] / p[i + 7], j = (q + 1) % ParticleSystem.MAX, al = Math.min(1, t * 2) * this.al[j], st = p[i + 15], sz = p[i + 8] * (1 + this.gr[j] * (1 - t));
      this.a.set([p[i], p[i + 1], p[i + 2], sz], n * 4); this.b.set([p[i + 3] * st, p[i + 4] * st, p[i + 5] * st, p[i + 12]], n * 4); this.c.set([p[i + 9], p[i + 10], p[i + 11], al], n * 4); n++; }
    this.n = n;
  }
  flush() { this.geo.instanceCount = this.n; for (const k of ['pA', 'pB', 'pC']) { const a = this.geo.attributes[k] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}

// ====================================================================== ribbons: sword arcs, scarves, tails, lightning
export class RibbonSystem {
  private sets: { geo: THREE.BufferGeometry; pos: Float32Array; col: Float32Array; al: Float32Array; idx: Uint16Array; v: number; i: number; mesh: THREE.Mesh }[] = [];
  constructor(mk: (dash: number) => THREE.Material, scene: THREE.Object3D) {
    for (const d of [0, 1, 2]) { const N = 6000, geo = new THREE.BufferGeometry(), s = { geo, pos: new Float32Array(N * 3), col: new Float32Array(N * 4), al: new Float32Array(N), idx: new Uint16Array(N * 3), v: 0, i: 0, mesh: new THREE.Mesh(geo, mk(d)) };
      geo.setAttribute('position', new THREE.BufferAttribute(s.pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(s.col, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('along', new THREE.BufferAttribute(s.al, 1).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(new THREE.BufferAttribute(s.idx, 1).setUsage(THREE.DynamicDrawUsage)); s.mesh.frustumCulled = false; s.mesh.matrixAutoUpdate = false; scene.add(s.mesh); this.sets.push(s); }
  }
  /** style 0 additive, 1 dashed additive, 2 solid cloth. pts: [ax,ay,az, bx,by,bz, alpha] per rung */
  strip(style: 0 | 1 | 2, pts: number[][], color: number, bright = 1, dashLen = 0.35) {
    const s = this.sets[style]; if (s.v + pts.length * 2 >= 6000 || pts.length < 2) return; const k = bright / 255, r = ((color >> 16) & 255) * k, g = ((color >> 8) & 255) * k, b = (color & 255) * k; let len = 0;
    pts.forEach((p, i) => { if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]); for (let q = 0; q < 2; q++) { const v = s.v + i * 2 + q; s.pos.set([p[q * 3], p[q * 3 + 1], p[q * 3 + 2]], v * 3); s.col.set([r, g, b, p[6]], v * 4); s.al[v] = len / dashLen; } if (i) { const v = s.v + i * 2; s.idx.set([v - 2, v - 1, v, v, v - 1, v + 1], s.i); s.i += 6; } }); s.v += pts.length * 2;
  }
  flush() { for (const s of this.sets) { s.geo.setDrawRange(0, s.i); s.mesh.visible = s.i > 0; for (const k of ['position', 'color', 'along']) { const a = s.geo.attributes[k] as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, s.v * a.itemSize); a.needsUpdate = true; } s.geo.index!.clearUpdateRanges(); s.geo.index!.addUpdateRange(0, s.i); s.geo.index!.needsUpdate = true; s.v = 0; s.i = 0; } }
}
