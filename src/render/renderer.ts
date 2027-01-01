// Nothing is drawn that cannot be seen: every view first gets a list of the parts, trees and strokes inside it.
// The picture is built in this order:
//   shadow maps (one for what stands still, kept between frames, one for what moves) -> (mirrored world for water)
//   -> depth of everything built -> G-buffer at full resolution, each pixel worked out once
//   -> one lighting pass that also weaves characters into every surface and draws broken contours
//   -> strokes: leaves, straw, grass, fur, all depth-tested and antialiased -> haloes, rain, sparks
//   -> bloom and grading
import * as THREE from 'three';
import { clamp, hypot2, smooth } from '../core/math';
import { GROUND_BY_ID, MATS } from '../world/materials';
import { biomeWeights } from '../world/overworld';
import { F, LightDef, NOWATER, Realm, SHAPE_ID, TREE_DIM, TREE_KINDS } from '../world/realm';
import { dressSteps } from './dress';
import { clipmap } from './geometry';
import { makeGlyphAtlas, TILE_H } from './glyphs';
import * as S from './glsl';
import { DynBatch, partList, Shapes, StaticParts } from './parts';
import { View } from './pull';
import { DressPool, Grove, Laid, Lawn } from './strokes';

export type { DynBatch };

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
export interface Quality { scale: number; cell: number; grass: number; detail: number; shadows: boolean; reflections: boolean; far: number; msaa: number; taps: number }

const CH = 48; // chunk size in metres
/** stale: what lies there is out of date, and stays until the new dressing is ready */
interface Patch { cx: number; cz: number; laid: Laid | null; stale: boolean }
/** How long the graphics chip spends on each step, where the browser allows asking */
export interface Prof { ext: any; q: WebGLQuery | null; name: string; pend: [string, WebGLQuery][]; ms: Record<string, number[]> }

export class Renderer {
  gl: THREE.WebGLRenderer;
  q: Quality = { scale: 2.25, cell: 6, grass: 1, detail: 1, shadows: true, reflections: true, far: 420, msaa: 4, taps: 6 };
  // shared uniforms: every material references these same objects
  u: Record<string, THREE.IUniform> = {};
  private scene = new THREE.Scene(); private paint = new THREE.Scene(); private fs = new THREE.Scene();
  private dummy = new THREE.Camera(); private fsMesh: THREE.Mesh; private litMesh: THREE.Mesh; private mainStrokes = new THREE.Group(); private mirrorStrokes = new THREE.Group(); private airStrokes = new THREE.Group();
  private shade = new THREE.Scene(); private shadeD = new THREE.Scene(); private mirror = new THREE.Scene();
  private rtG!: THREE.WebGLRenderTarget; private rtMain!: THREE.WebGLRenderTarget; private rtR!: THREE.WebGLRenderTarget; private rtRL!: THREE.WebGLRenderTarget; private rtB: THREE.WebGLRenderTarget[] = [];
  private rtS!: THREE.WebGLRenderTarget; private rtSD!: THREE.WebGLRenderTarget; private mBloom: THREE.RawShaderMaterial; private mFinal: THREE.RawShaderMaterial; private mHole: THREE.RawShaderMaterial; private mGround: THREE.RawShaderMaterial; private mWater: THREE.RawShaderMaterial;
  private shapes: Shapes; private parts: StaticParts; private grove: Grove; private lawn = new Lawn(); private pool: DressPool; private strip3: { p: THREE.BufferAttribute; i: THREE.BufferAttribute };
  private solid = partList(16384); private cut = partList(2048); private cloth = partList(1024); private solidM = partList(8192); private clothM = partList(512); private solidS = partList(16384); private view_ = new View(); private viewM = new View(); private viewS = new View();
  private realm!: Realm;
  private tHeight!: THREE.DataTexture; private tSlope!: THREE.DataTexture; private slope!: Uint16Array; private tKind!: THREE.DataTexture; private tFire!: THREE.DataTexture; private tShade!: THREE.DataTexture; private tLamp!: THREE.DataTexture;
  private hwData!: Float32Array; private fireData!: Uint8Array; private shadeData!: Uint8Array; private lampData!: Uint16Array; private lampN = 1024; private lampSet: LightDef[] = []; private dirty: [number, number, number, number] | null = null;
  private ground: { world: THREE.Mesh; mirror: THREE.Mesh; shade: THREE.Mesh; water: THREE.Mesh } | null = null; private terrainGeo = new Map<string, THREE.BufferGeometry>(); private wet = new Map<number, number>();
  private patches = new Map<number, Patch>(); private chunkParts = new Map<number, number[]>(); private full = false;
  private treeChunks = new Map<number, number[]>(); private nearTrees: number[] = []; private treeDirty = true; private lastTree = { x: 1e9, z: 1e9 };
  private shadow = { x: 1e9, y: 0, z: 0, R: 0, tick: -99, dirty: true };
  dyn: DynBatch; ghosts: DynBatch; hair: HairBatch; halos: HaloBatch;
  private rain: THREE.Mesh; prof: Prof | null = null;
  particles: ParticleSystem; ribbons: RibbonSystem;
  W = 1; H = 1; dpr = 1;
  cam: CamState = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.9, dist: 22, fov: 0.7 };
  camPos = new THREE.Vector3(); right = new THREE.Vector3(); up = new THREE.Vector3(); fwd = new THREE.Vector3();
  vp = new THREE.Matrix4(); proj = new THREE.Matrix4(); view = new THREE.Matrix4();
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
    U('uLP', Array.from({ length: S.MAXL }, v4)); U('uLC', Array.from({ length: S.MAXL }, v4)); U('uLN', 0); U('uLD', 0); U('uTaps', 6);
    U('uSunDir', v3()); U('uSunCol', v3()); U('uAmbSky', v3()); U('uAmbGround', v3()); U('uFog', v4()); U('uFogSun', v3()); U('tShadow', null); U('tShadowD', null); U('uDyn', new THREE.Vector4(2, 2, -2, -2)); U('uShadowVP', m4()); U('tCob', null); U('tNoise', this.noise()); U('tSlope', null); U('uShadowOn', 0);
    U('g0', null); U('g1', null); U('g2', null); U('gD', null); U('tRefl', null); U('uReflY', v4()); U('uStars', 0); U('uWetness', 0); U('uMoonDir', v3()); U('uRay0', v3()); U('uRayX', v3()); U('uRayY', v3()); U('uNF', new THREE.Vector4(0.5, 1200, 1, 1)); U('uAscii', 1); U('uMist', 0);
    U('tAtlas', makeGlyphAtlas()); U('uPush', Array.from({ length: 8 }, v4)); U('uGCenter', v2()); U('uRain', v4());

    const mat = (vs: string, fs: string, extra: Record<string, THREE.IUniform> = {}, o: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.u, ...extra }, side: THREE.DoubleSide, ...o });
    const def = (...n: string[]) => ({ defines: Object.fromEntries(n.map((k) => [k, 1])) }), depth = { ...def('DEPTH'), colorWrite: false };
    this.shapes = new Shapes(this.gl); this.parts = new StaticParts(this.gl, this.shapes); this.grove = new Grove(this.gl); this.pool = new DressPool(this.gl); this.dyn = new DynBatch(this.gl, this.shapes);
    this.mGround = mat(S.TERRAIN_VS, S.TERRAIN_FS); this.mHole = mat(S.TERRAIN_VS, S.TERRAIN_FS, {}, def('FULL')); this.mWater = mat(S.TERRAIN_VS, S.TERRAIN_FS, {}, def('WATER'));
    const pass = { depthTest: false, depthWrite: false };
    this.mBloom = mat(S.FS_VS, S.BLOOM_FS, { t: { value: null }, uDir: { value: v2() }, uThresh: { value: 0 } }, pass);
    this.mFinal = mat(S.FS_VS, S.FINAL_FS, { tMain: { value: null }, tB1: { value: null }, tB2: { value: null }, uFx: { value: v4() }, uFlashCol: { value: v3() } }, pass);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.fsMesh = this.add(this.fs, new THREE.Mesh(tri, this.mBloom)); this.paint.matrixAutoUpdate = false;
    // the cobble pattern is painted once and read ever after
    const cob = this.cob = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); this.u.tCob.value = cob.texture;
    const mCob = mat(S.FS_VS, S.COB_FS, {}, pass), paint = () => { this.u.tCob.value = null; this.quad(mCob, cob); this.u.tCob.value = cob.texture; this.gl.setRenderTarget(null); }; paint(); this.canvas.addEventListener('webglcontextrestored', paint);
    this.litMesh = this.add(this.paint, new THREE.Mesh(tri, mat(S.FS_VS, S.LIGHT_FS, {}, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }))); this.paint.add(this.mainStrokes, this.mirrorStrokes, this.airStrokes);


    // one table for the parts that stand, another for those that move; the same few programs for both
    const tMesh = { value: this.shapes.tab.tex }, still = (this.uPart = { value: null as THREE.Texture | null }), moves = this.dyn.tex, F_ = { side: THREE.FrontSide }, B_ = { side: THREE.BackSide };
    const part = (t: THREE.IUniform, o: any) => mat(S.PART_VS, o.defines?.DEPTH ? S.DEPTH_FS : S.PART_FS, { tPart: t, tMesh }, o), put = (sc: THREE.Object3D, g: { geo: THREE.BufferGeometry }, m: THREE.Material) => this.add(sc, new THREE.Mesh(g.geo, m));
    // laid a hair deeper than the surface itself, so the surface always wins and all behind it is refused
    const first = { ...depth, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 };
    put(this.scene, this.solid, part(still, { ...first, ...F_ })); put(this.scene, this.dyn.list, part(moves, first));
    const wood = { tTree: (this.uTree = { value: null as THREE.Texture | null }), tWood: { value: this.grove.mesh.tex } }, mWood = mat(S.TREE_VS, S.TREE_FS, wood); put(this.scene, this.grove.wood, mWood);
    const fullStill = part(still, def('FULL')); put(this.scene, this.cut, mat(S.PART_VS, S.HOLE_FS, { tPart: still, tMesh }, { colorWrite: false })); put(this.scene, this.cut, part(still, { ...def('FULL'), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); put(this.scene, this.cloth, fullStill); put(this.scene, this.solid, part(still, F_)); put(this.scene, this.dyn.list, part(moves, {}));
    put(this.mirror, this.solidM, part(still, { ...def('FULL'), ...B_ })); put(this.mirror, this.clothM, fullStill); put(this.mirror, this.dyn.list, part(moves, def('FULL'))); put(this.mirror, this.grove.woodM, mWood);
    put(this.shade, this.solidS, part(still, depth)); put(this.shade, this.grove.woodS, mat(S.TREE_VS, S.TREE_SHADE_FS, wood, depth)); put(this.shadeD, this.dyn.list, part(moves, depth));
    this.mShade = mat(S.TERRAIN_VS, S.DEPTH_FS, {}, { colorWrite: false });

    this.strip3 = { p: new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, -1, 1, 0, 1, 1, 0]), 3), i: new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]), 1) };
    const strip = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.strip3.p); g.setIndex(this.strip3.i); return g; };
    put(this.mainStrokes, this.lawn.list, mat(S.GRASS_VS, S.STROKE_FS, { uRings: { value: this.lawn.rings } }));
    const mDress = mat(S.DRESS_VS, S.STROKE_FS, { tDress: { value: this.pool.tab.tex } }), mLeaf = mat(S.LEAF_VS, S.STROKE_FS, { tStroke: { value: this.grove.strokes.tex }, tTree: this.uTree });
    put(this.mainStrokes, this.pool.list, mDress); put(this.mainStrokes, this.grove.leaves, mLeaf); put(this.mirrorStrokes, this.pool.mirror, mDress); put(this.mirrorStrokes, this.grove.leavesM, mLeaf);
    this.hair = new HairBatch(strip(), mat(S.DRESS_VS, S.STROKE_FS, {}, def('HAIR')), this.airStrokes);

    const quadG = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); return g; };
    const over = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
    this.halos = new HaloBatch(quadG(), mat(S.HALO_VS, S.HALO_FS, {}, { ...over, blendDst: THREE.OneFactor }), this.airStrokes);
    this.ghosts = new DynBatch(this.gl, this.shapes, 512); this.add(this.airStrokes, new THREE.Mesh(this.ghosts.list.geo, mat(S.PART_VS, S.GHOST_FS, { tPart: this.ghosts.tex, tMesh }, { ...over, blendDst: THREE.OneFactor })));
    const rg = quadG(); rg.instanceCount = 2600; this.rain = this.add(this.airStrokes, new THREE.Mesh(rg, mat(S.RAIN_VS, S.RAIN_FS, {}, over)));
    this.particles = new ParticleSystem(mat(S.PART_SYS_VS, S.PART_SYS_FS, {}, over), this.airStrokes);
    this.ribbons = new RibbonSystem((dash) => mat(S.RIBBON_VS, S.RIBBON_FS, { uDash: { value: dash } }, over), this.airStrokes);
    this.resize();
  }
  private add<T extends THREE.Mesh>(s: THREE.Object3D, m: T): T { m.frustumCulled = false; m.matrixAutoUpdate = false; s.add(m); return m; }
  private uPart!: THREE.IUniform; private uTree!: THREE.IUniform; private mShade!: THREE.RawShaderMaterial;
  private noise() { const n = 256, d = new Uint8Array(n * n), fr = (v: number) => v - Math.floor(v); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = fr(x * 0.1031), b = fr(y * 0.1031), c = a; const k = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += k; b += k; c += k; d[y * n + x] = Math.round(fr((a + b) * c) * 255); } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }
  private depthTex(w: number, h: number, type: THREE.TextureDataType = THREE.UnsignedIntType) { const d = new THREE.DepthTexture(w, h, type); d.minFilter = d.magFilter = THREE.NearestFilter; return d; }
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
    const n = this.q.scale >= 2 ? 2048 : 1024; if (!this.rtS || this.rtS.width !== n) {
      const sm = (old: THREE.WebGLRenderTarget | undefined, w: number) => { old?.depthTexture?.dispose(); old?.dispose(); const t = new THREE.WebGLRenderTarget(w, w, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, depthBuffer: true, generateMipmaps: false }), d = this.depthTex(w, w, THREE.UnsignedShortType); d.minFilter = d.magFilter = THREE.LinearFilter; d.compareFunction = THREE.LessEqualCompare; t.depthTexture = d;
        // the map must exist before anything samples it, or every world draw is dropped when shadows are off
        this.gl.setRenderTarget(t); this.gl.clear(true, true, false); this.gl.setRenderTarget(null); return t; };
      this.rtS = sm(this.rtS, n); this.rtSD = sm(this.rtSD, 1024); this.shadow.dirty = true; this.shadow.tick = -99; }
  }

  // ------------------------------------------------------------------ realm data
  setRealm(r: Realm) {
    this.realm = r; for (const t of [this.tHeight, this.tKind, this.tFire, this.tShade, this.tLamp, this.tSlope]) t?.dispose();
    this.hwData = new Float32Array(r.hn * r.hn * 2); this.fireData = new Uint8Array(r.hn * r.hn * 2); this.shadeData = new Uint8Array(r.kn * r.kn * 2); this.lampN = r.interior ? 512 : 1024; this.lampData = new Uint16Array(this.lampN * this.lampN * 4);
    for (let i = 0; i < r.height.length; i++) { this.hwData[i * 2] = r.height[i]; this.hwData[i * 2 + 1] = r.water[i]; this.fireData[i * 2] = r.burnt[i]; this.fireData[i * 2 + 1] = r.flame[i]; }
    this.bakeShade(0, 0, r.kn - 1, r.kn - 1, true); this.lampSet = [...r.lights]; this.bakeLamps(-r.half, -r.half, r.half, r.half);
    this.slope = new Uint16Array(r.hn * r.hn * 2); this.bakeSlope(0, 0, r.hn - 1, r.hn - 1); this.tSlope = new THREE.DataTexture(this.slope, r.hn, r.hn, THREE.RGFormat, THREE.HalfFloatType);
    this.tHeight = new THREE.DataTexture(this.hwData, r.hn, r.hn, THREE.RGFormat, THREE.FloatType); this.tKind = new THREE.DataTexture(r.kind, r.kn, r.kn, THREE.RedFormat, THREE.UnsignedByteType); this.tFire = new THREE.DataTexture(this.fireData, r.hn, r.hn, THREE.RGFormat, THREE.UnsignedByteType); this.tShade = new THREE.DataTexture(this.shadeData, r.kn, r.kn, THREE.RGFormat, THREE.UnsignedByteType); this.tLamp = new THREE.DataTexture(this.lampData, this.lampN, this.lampN, THREE.RGBAFormat, THREE.HalfFloatType);
    for (const t of [this.tHeight, this.tKind, this.tFire, this.tShade, this.tLamp, this.tSlope]) { t.minFilter = t.magFilter = t === this.tShade || t === this.tLamp || t === this.tSlope ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; this.gl.initTexture(t); }
    this.u.tHeight.value = this.tHeight; this.u.tKind.value = this.tKind; this.u.tFire.value = this.tFire; this.u.tShade.value = this.tShade; this.u.tLamp.value = this.tLamp; this.u.tSlope.value = this.tSlope;
    this.u.uWorld.value.set(r.half, r.hs, r.hn, r.kn); this.u.uInterior.value = r.interior ? 1 : 0;
    if (this.ground) for (const [sc, m] of [[this.scene, this.ground.world], [this.scene, this.ground.water], [this.mirror, this.ground.mirror], [this.shade, this.ground.shade]] as const) sc.remove(m);
    const key = r.interior ? 'i' : 'o'; if (!this.terrainGeo.has(key)) this.terrainGeo.set(key, r.interior ? clipmap(1, 48, 2) : clipmap(2, 64, 5));
    const g = this.terrainGeo.get(key)!, M = (m: THREE.Material) => new THREE.Mesh(g, m); this.ground = { world: this.add(this.scene, M(r.interior ? this.mHole : this.mGround)), water: this.add(this.scene, M(this.mWater)), mirror: this.add(this.mirror, M(this.mHole)), shade: this.add(this.shade, M(this.mShade)) };
    this.wet.clear(); for (let j = 0; j < r.hn; j++) for (let i = 0; i < r.hn; i++) { const w = r.water[j * r.hn + i]; if (w > -500 && w > r.height[j * r.hn + i] - 1.5) { const k = this.key(i * r.hs - r.half, j * r.hs - r.half); this.wet.set(k, Math.max(w, this.wet.get(k) ?? -1e9)); } }
    for (const c of this.patches.values()) this.dropDress(c); this.patches.clear(); this.chunkParts.clear(); this.treeChunks.clear(); this.dirty = null; this.shadow.dirty = true; this.shadow.x = 1e9;
    this.parts.set(r); this.uPart.value = this.parts.tab.tex; this.grove.set(this.gl, r); this.uTree.value = this.grove.trees.tex; this.lawn.set(r);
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
  /** how steeply the ground climbs along x and z */
  private bakeSlope(ax: number, az: number, bx: number, bz: number) { const r = this.realm, n = r.hn, H = r.height, h16 = THREE.DataUtils.toHalfFloat, k = 1 / (2 * r.hs), c = (v: number) => clamp(v, -60, 60); for (let j = az; j <= bz; j++) for (let i = ax; i <= bx; i++) { const o = j * n + i, x = c((H[o + (i < n - 1 ? 1 : 0)] - H[o - (i ? 1 : 0)]) * k), z = c((H[o + (j < n - 1 ? n : 0)] - H[o - (j ? n : 0)]) * k); this.slope[o * 2] = x ? h16(x) : 0; this.slope[o * 2 + 1] = z ? h16(z) : 0; } }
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
      if (what.height) { this.sub(this.tHeight, ax, az, bx - ax + 1, bz - az + 1, n, gl.RG, gl.FLOAT, this.hwData, 2); const a = Math.max(0, ax - 1), b = Math.max(0, az - 1), c = Math.min(n - 1, bx + 1), d = Math.min(n - 1, bz + 1); this.bakeSlope(a, b, c, d); this.sub(this.tSlope, a, b, c - a + 1, d - b + 1, n, gl.RG, gl.HALF_FLOAT, this.slope, 2); this.shadow.dirty = true; }
      if (what.fire) this.sub(this.tFire, ax, az, bx - ax + 1, bz - az + 1, n, gl.RG, gl.UNSIGNED_BYTE, this.fireData, 2);
    }
    if (what.height) for (const c of this.patches.values()) if (c.cx + CH / 2 > x0 && c.cx - CH / 2 < x1 && c.cz + CH / 2 > z0 && c.cz - CH / 2 < z1) c.stale = true;
    if (what.kind) { const m = r.kn, ax = clamp(Math.floor(x0 + r.half), 0, m - 1), az = clamp(Math.floor(z0 + r.half), 0, m - 1), bx = clamp(Math.ceil(x1 + r.half), 0, m - 1), bz = clamp(Math.ceil(z1 + r.half), 0, m - 1); this.sub(this.tKind, ax, az, bx - ax + 1, bz - az + 1, m, gl.RED, gl.UNSIGNED_BYTE, r.kind, 1); this.lawn.redo(x0, z0, x1, z1); }
  }

  // ------------------------------------------------------------------ parts, and what grows on them
  private job: { c: Patch; it: Generator<void, Laid | null> } | null = null;
  private halt() { this.job?.it.return(null); this.job = null; }
  private dropDress(c: Patch) { if (this.job?.c === c) this.halt(); if (c.laid) { this.pool.drop(c.laid); c.laid = null; this.full = false; } }
  private *dressing(c: Patch): Generator<void, Laid | null> {
    const p = this.realm.parts, ids = (this.chunkParts.get(this.key(c.cx, c.cz)) ?? []).filter((i) => !(p.flags[i] & F.DEAD)), b = this.realm.interior ? null : biomeWeights(c.cx, c.cz), snow = b ? b.mountain * smooth(38, 54, this.realm.h(c.cx, c.cz)) : 0;
    return yield* this.pool.laying(yield* dressSteps(this.realm, ids, c.cx, c.cz, CH, b ? (1 - b.desert) * (1 - b.ash) * (1 - snow * 0.6) : 0.4, snow));
  }
  /** dress a patch for so many milliseconds. What broke off in the meantime stays off */
  private work(ms: number) {
    const j = this.job; if (!j) return; const end = performance.now() + ms; for (;;) { const s = j.it.next(); if (s.done) { this.job = null; const l = s.value, fl = this.realm.parts.flags; if (!l) this.full = true; else { if (j.c.laid) this.pool.drop(j.c.laid); j.c.laid = l; for (let k = 0; k < l.d.count; k++) if (l.d.part[k] >= 0 && fl[l.d.part[k]] & F.DEAD) { l.d.a[k * 4 + 3] = 0; this.pool.redo(l, k); } } return; } if (performance.now() > end) return; }
  }
  private buildDress(c: Patch) { this.halt(); c.stale = false; this.job = { c, it: this.dressing(c) }; this.work(Infinity); }
  /** A part died: hide it and everything that grew on it. */
  hidePart(i: number) {
    const p = this.realm.parts, x = p.pos[i * 3], z = p.pos[i * 3 + 2]; this.touch(x, z, Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 1); this.parts.hide(i); this.shadow.dirty = true;
    const l = this.patches.get(this.key(x, z))?.laid; if (l) for (let k = 0; k < l.d.count; k++) if (l.d.part[k] === i) { l.d.a[k * 4 + 3] = 0; this.pool.redo(l, k); }
  }
  /** A part was rebuilt. */
  showPart(i: number) { const p = this.realm.parts, x = p.pos[i * 3], z = p.pos[i * 3 + 2], c = this.patches.get(this.key(x, z)); this.touch(x, z, Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 1); this.parts.show(i); this.parts.recolor(i); this.shadow.dirty = true; if (c) c.stale = true; }
  /** Blacken a part (burning building). */
  charPart(i: number) {
    const p = this.realm.parts; for (let c = 0; c < 3; c++) p.col[i * 4 + c] *= 0.35; this.parts.recolor(i);
    const l = this.patches.get(this.key(p.pos[i * 3], p.pos[i * 3 + 2]))?.laid; if (l) for (let k = 0; k < l.d.count; k++) if (l.d.part[k] === i) { if (k % 3) l.d.a[k * 4 + 3] = 0; else for (let c = 0; c < 3; c++) l.d.c[k * 4 + c] *= 0.3; this.pool.redo(l, k); }
  }
  /** New parts were appended to the realm at runtime (construction). */
  addedParts(from: number) { const p = this.realm.parts, seen = new Set<number>(); for (let i = from; i < p.n; i++) { const x = p.pos[i * 3], z = p.pos[i * 3 + 2], k = this.key(x, z); const l = this.chunkParts.get(k); if (l) l.push(i); else this.chunkParts.set(k, [i]); seen.add(k); this.touch(x, z, Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 1); } this.parts.added(from); this.uPart.value = this.parts.tab.tex; this.shadow.dirty = true; for (const k of seen) { const c = this.patches.get(k); if (c) c.stale = true; } }
  treesChanged() { this.treeDirty = true; this.shadow.dirty = true; this.grove.sync(); }

  private stream(cx: number, cz: number) {
    const reach = clamp(this.cam.dist * 2.1, 56, this.eager ? 190 : 100), bx = Math.floor(cx / CH), bz = Math.floor(cz / CH), R = Math.ceil(reach / CH) + 1; let best: Patch | null = null, bd = reach;
    for (const [k, c] of this.patches) { const d = Math.max(0, hypot2(c.cx - cx, c.cz - cz) - CH * 0.55); if (d > reach + 40) { this.dropDress(c); this.patches.delete(k); } }
    const todo: [number, Patch][] = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const k = (bz + j + 200) * 1000 + bx + i + 200; let c = this.patches.get(k); const x = (bx + i + 0.5) * CH, z = (bz + j + 0.5) * CH, d = Math.max(0, hypot2(x - cx, z - cz) - CH * 0.55); if (d >= reach) continue; if (!c) this.patches.set(k, (c = { cx: x, cz: z, laid: null, stale: false })); if ((!c.laid || c.stale) && !this.full) { if (this.eager) todo.push([d, c]); else if (d < bd) { bd = d; best = c; } } }
    for (const [, c] of todo.sort((a, b) => a[0] - b[0])) if (!this.full) this.buildDress(c); if (best && !this.job) { best.stale = false; this.job = { c: best, it: this.dressing(best) }; } if (this.job) this.work(!this.job.c.laid && hypot2(this.job.c.cx - cx, this.job.c.cz - cz) < CH * 0.75 ? 10 : 1.2);
    if (this.treeDirty || hypot2(cx - this.lastTree.x, cz - this.lastTree.z) > 10) {
      this.treeDirty = false; this.lastTree = { x: cx, z: cz }; const T = this.realm.trees, TR = Math.min(this.realm.interior ? 90 : this.q.far, 280), r2 = Math.ceil(600 / CH), l: [number, number][] = [];
      for (let j = -r2; j <= r2; j++) for (let i = -r2; i <= r2; i++) { const q = this.treeChunks.get((bz + j + 200) * 1000 + bx + i + 200); if (q) for (const t of q) if (T.state[t] !== 2) { const d = hypot2(T.x[t] - cx, T.z[t] - cz); if (d < (T.kind[t] === 7 ? 600 : TR)) l.push([d, t]); } }
      this.nearTrees = l.sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    }
  }
  private dressIn(v: View, L: typeof this.pool.list, far: number, k: number) { let n = 0; L.n = 0; const e = this.u.uCam.value as THREE.Vector3; for (const c of this.patches.values()) if (c.laid && hypot2(c.cx - e.x, c.cz - e.z) < far + CH) n += this.pool.see(v, c.laid, e.x, e.y, e.z, k, L); L.flush(); return n; }
  private waterIn(v: View) { const far = this.q.far, x = this.u.uFocus.value.x, z = this.u.uFocus.value.z; for (const [k, y] of this.wet) { const cx = ((k % 1000) - 200 + 0.5) * CH, cz = (Math.floor(k / 1000) - 200 + 0.5) * CH; if (hypot2(cx - x, cz - z) < far + CH && v.box(cx - CH / 2, y - 6, cz - CH / 2, cx + CH / 2, y + 1, cz + CH / 2)) return true; } return false; }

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
  /** the colours of a shadow map are never read: tell the chip not to keep them */
  private forget() { const gl = this.gl.getContext() as WebGL2RenderingContext; gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); }
  /** the depth of a finished picture is never read again: say so while it is still on the chip, and a phone never writes it out */
  private spent() { const gl = this.gl.getContext() as WebGL2RenderingContext; gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); }
  private cob!: THREE.WebGLRenderTarget;
  private quad(m: THREE.RawShaderMaterial, rt: THREE.WebGLRenderTarget | null) { this.fsMesh.material = m; this.gl.setRenderTarget(rt); if (rt) this.forget(); /* every pixel is about to be painted over: do not fetch the old ones */ this.gl.render(this.fs, this.dummy); }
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
    if (this.tick % 20 === 1) this.refresh();

    const near = c.dist > 40 ? 1.5 : 0.5, farP = 1500, asp = this.W / this.H, th = Math.tan(c.fov / 2); u.uNF.value.set(near, farP, Math.max(1, Math.round(this.dpr * 0.55)), Math.max(0, Math.log2(TILE_H / (this.q.cell * this.dpr)) - 0.35));
    this.proj.makePerspective(-near * th * asp, near * th * asp, near * th, -near * th, near, farP); this.lookMatrix(this.view, this.camPos); this.vp.multiplyMatrices(this.proj, this.view); this.view_.from(this.vp); this.u.uTaps.value = this.q.taps; this.pickLights(lights, r.interior || env.night > 0.35, o.reflectY);
    const px = (2 * th) / this.H; const setPx = (k: number) => u.uPx.value.set(px * k, px * this.q.cell * this.dpr, this.W / k, this.H / k); setPx(1);
    const rays = (m: number) => { const f = this.fwd, ri = this.right, up = this.up, a = th * asp; u.uRay0.value.set(f.x - ri.x * a - up.x * th, m * (f.y - ri.y * a - up.y * th), f.z - ri.z * a - up.z * th); u.uRayX.value.set(ri.x * 2 * a, m * ri.y * 2 * a, ri.z * 2 * a); u.uRayY.value.set(up.x * 2 * th, m * up.y * 2 * th, up.z * 2 * th); };

    this.stream(c.x, c.z); const step = r.interior ? 2 : 32; u.uGrid.value.set(Math.round(c.x / step) * step, Math.round(c.z / step) * step);
    this.hair.flush(); this.ribbons.flush(); this.particles.flush(); this.parts.tab.flush(); this.grove.trees.flush(); this.pool.tab.flush(); const E = this.camPos, sOn = env.shadow && this.q.shadows, D = this.q.detail, hw = this.halos.mesh; hw.visible = true;
    this.dyn.flush(E.x, E.y, E.z, px); this.ghosts.flush(E.x, E.y, E.z, px);

    // 1. shadows. What stands still is drawn a few times a second, what moves every frame, both from the same place
    u.uShadowOn.value = sOn ? 1 : 0;
    if (sOn) {
      const R = clamp(c.dist * 1.75, 30, 150), S0 = this.shadow, f = new THREE.Vector3(c.x, c.y, c.z).addScaledVector(new THREE.Vector3(this.fwd.x, 0, this.fwd.z), c.dist * 0.35), gone = Math.hypot(f.x - S0.x, f.y - S0.y, f.z - S0.z), age = this.tick - S0.tick;
      u.tShadow.value = u.tShadowD.value = null; u.uPass.value = 1; u.uClip.value.w = 0; u.uCam.value.copy(E);
      if (age >= 16 || gone > R * 0.07 || Math.abs(R - S0.R) > S0.R * 0.05 || (S0.dirty && age >= 4) || this.eager) {
        S0.x = f.x; S0.y = f.y; S0.z = f.z; S0.R = R; S0.tick = this.tick; S0.dirty = false; const z = env.sunDir, sx = new THREE.Vector3(0, 1, 0).cross(z).normalize(), sy = new THREE.Vector3().crossVectors(z, sx), tx = (2 * R) / this.rtS.width, fx = Math.round(f.dot(sx) / tx) * tx, fy = Math.round(f.dot(sy) / tx) * tx, fz = f.dot(z);
        const v = new THREE.Matrix4().set(sx.x, sx.y, sx.z, -fx, sy.x, sy.y, sy.z, -fy, z.x, z.y, z.z, -fz, 0, 0, 0, 1), pr = new THREE.Matrix4().makeOrthographic(-R, R, R, -R, -160, 160); u.uShadowVP.value.multiplyMatrices(pr, v); this.viewS.from(u.uShadowVP.value);
        this.solidS.n = 0; this.parts.see(this.viewS, { fx: f.x, fz: f.z, ex: E.x, ey: E.y, ez: E.z, far: R + 26, px, small: 0, solid: this.solidS, cloth: null, shadow: true }); this.solidS.flush(); this.grove.shade(this.nearTrees, f.x, f.z, R + 6); this.grove.woodS.flush();
        this.mark('shadow still'); u.uVP.value.copy(u.uShadowVP.value); this.draw(this.shade, this.rtS); this.forget();
      }
      // the patch of the map where anything moves
      const lo = this.dyn.lo, hi = this.dyn.hi, bx = u.uDyn.value as THREE.Vector4, q = new THREE.Vector3(); bx.set(2, 2, -2, -2); if (this.dyn.n) { for (let i = 0; i < 8; i++) { q.set(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).applyMatrix4(u.uShadowVP.value); bx.x = Math.min(bx.x, q.x * 0.5 + 0.495); bx.y = Math.min(bx.y, q.y * 0.5 + 0.495); bx.z = Math.max(bx.z, q.x * 0.5 + 0.505); bx.w = Math.max(bx.w, q.y * 0.5 + 0.505); } this.mark('shadow moving'); u.uVP.value.copy(u.uShadowVP.value); this.draw(this.shadeD, this.rtSD); this.forget(); }
    }
    u.tShadow.value = this.rtS.depthTexture; u.tShadowD.value = this.rtSD.depthTexture;

    // 2. mirrored world for the nearest water plane
    const refl = this.q.reflections && o.reflectY !== null; u.uReflY.value.set(o.reflectY ?? 0, refl ? 1 : 0, env.rain * (env.precip < 0.5 ? 1 : 0), 0);
    if (refl) {
      const L = o.reflectY!, M = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * L, 0, 0, 1, 0, 0, 0, 0, 1), rvp = new THREE.Matrix4().multiplyMatrices(this.vp, M), V = this.viewM.from(rvp);
      u.uVP.value.copy(rvp); u.uPass.value = 2; u.uClip.value.set(0, L - 0.04, 0, 1); u.uCam.value.copy(E); u.uCam.value.y = 2 * L - E.y; u.tRefl.value = null; setPx(2); rays(-1); const e = u.uCam.value as THREE.Vector3;
      this.solidM.n = this.clothM.n = 0; this.parts.see(V, { fx: c.x, fz: c.z, ex: e.x, ey: e.y, ez: e.z, far: 120, px: px * 2, small: 3, solid: this.solidM, cloth: this.clothM }); this.solidM.flush(); this.clothM.flush(); this.grove.see(V, this.nearTrees, e.x, e.y, e.z, D, px * 2, 150, true); this.grove.woodM.flush(); this.grove.leavesM.flush();
      this.mark('mirror'); this.setG(null); this.draw(this.mirror, this.rtR); this.dressIn(V, this.pool.mirror, 110, 0.4 * (0.35 + 0.65 * D));
      this.setG(this.rtR); this.mainStrokes.visible = false; this.mirrorStrokes.visible = true; this.rain.visible = false; this.draw(this.paint, this.rtRL); this.spent(); u.uClip.value.w = 0;
    }
    u.tRefl.value = this.rtRL.texture; u.uClip.value.w = 0; setPx(1); rays(1);

    // 3. the world, lit and woven, with every stroke on top
    u.uVP.value.copy(this.vp); u.uPass.value = 0; u.uCam.value.copy(E); const V = this.view_; this.solid.n = this.cut.n = this.cloth.n = 0;
    this.parts.see(V, { fx: c.x, fz: c.z, ex: E.x, ey: E.y, ez: E.z, far: this.q.far, px, small: 1.2, solid: this.solid, cut: this.cut, cloth: this.cloth, hide: { ...(o.player ?? { x: 0, y: 1e9, z: 0 }), r: u.uPlayer.value.w, inside: o.inside } }); this.solid.flush(); this.cut.flush(); this.cloth.flush();
    this.grove.see(V, this.nearTrees, E.x, E.y, E.z, D, px, 1e9, false); this.grove.wood.flush(); this.grove.leaves.flush(); this.ground!.water.visible = this.wet.size > 0 && this.waterIn(V);
    this.mark('world'); this.setG(null); this.draw(this.scene, this.rtG);
    const reach = Math.min(1.6, 1 / Math.tan(Math.max(0.35, c.pitch))), gx = c.x + this.fwd.x * c.dist * 0.18 * reach, gz = c.z + this.fwd.z * c.dist * 0.18 * reach; u.uGCenter.value.set(gx, gz); this.lawn.see(V, gx, gz, c.dist, this.q.grass); this.lawn.list.flush(); this.stats.dress = this.dressIn(V, this.pool.list, 230, 0.35 + 0.65 * D) + this.lawn.blades; this.stats.leaves = this.grove.leafN;
    this.mark('light and strokes'); this.setG(this.rtG); this.mainStrokes.visible = true; this.mirrorStrokes.visible = false; this.rain.visible = env.rain > 0.01; this.draw(this.paint, this.rtMain); if (!this.q.msaa) this.spent();

    // 4. bloom and grading
    this.mark('bloom and grading'); const [b0, b1, b2, b3] = this.rtB; this.blur(this.rtMain, b0, 1, 0, 0.72); this.blur(b0, b1, 0, 1); this.blur(b1, b2, 1.4, 0); this.blur(b2, b3, 0, 1); this.blur(b3, b2, 1, 0); this.blur(b2, b3, 0, 1);
    const fu = this.mFinal.uniforms; fu.tMain.value = this.rtMain.texture; fu.tB1.value = b1.texture; fu.tB2.value = b3.texture; fu.uFx.value.set(0.55, this.fx.hurt, this.fx.desat, this.fx.flash); fu.uFlashCol.value.copy(this.fx.flashCol); this.quad(this.mFinal, null); this.mark('');
    this.stats.calls = this.gl.info.render.calls; this.stats.tris = this.gl.info.render.triangles; this.setG(null); this.dyn.begin(); this.ghosts.begin(); this.hair.begin();
  }
  /** ask the chip to time each step. False where the browser does not allow it */
  timing(on: boolean): boolean { const gl = this.gl.getContext() as WebGL2RenderingContext; if (!on) { this.mark(''); this.prof = null; return false; } const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return false; this.prof = { ext, q: null, name: '', pend: [], ms: {} }; return true; }
  private mark(name: string) {
    const p = this.prof; if (!p) return; const gl = this.gl.getContext() as WebGL2RenderingContext; if (p.q) { gl.endQuery(p.ext.TIME_ELAPSED_EXT); p.pend.push([p.name, p.q]); p.q = null; }
    if (name) { p.name = name; p.q = gl.createQuery(); if (p.q) gl.beginQuery(p.ext.TIME_ELAPSED_EXT, p.q); return; }
    const bad = gl.getParameter(p.ext.GPU_DISJOINT_EXT); while (p.pend.length && gl.getQueryParameter(p.pend[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [n, q] = p.pend.shift()!, v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!bad && v < 1000) (p.ms[n] ??= []).push(v); }
  }
  private setG(rt: THREE.WebGLRenderTarget | null) { this.u.g0.value = rt?.textures[0] ?? null; this.u.g1.value = rt?.textures[1] ?? null; this.u.g2.value = rt?.textures[2] ?? null; this.u.gD.value = rt?.depthTexture ?? null; }
  private pickLights(ls: PLight[], dark: boolean, water: number | null) {
    const c = this.cam; const s = ls.map((l) => { const d = Math.hypot(l.x - c.x, l.z - c.z), free = !l.fixed && !('part' in l); return { l, d, free, k: ((l.power * l.radius) / (6 + d * d * 0.05)) * (free ? 4 : 1) }; }).filter((e) => e.d < e.l.radius + 60 + c.dist).sort((a, b) => b.k - a.k); const V = this.view_, near = s.filter(({ l }) => V.ball(l.x, l.y, l.z, l.radius) || (water !== null && V.ball(l.x, 2 * water - l.y, l.z, l.radius * 1.5))); // only lights that reach the picture
    const n = Math.min(S.MAXL, near.length), top = near.slice(0, n).sort((a, b) => Number(b.free || !dark) - Number(a.free || !dark)); this.u.uLD.value = top.filter((e) => e.free || !dark).length;
    for (let i = 0; i < n; i++) { const { l, free } = top[i]; this.u.uLP.value[i].set(l.x, l.y, l.z, l.radius); this.u.uLC.value[i].set(l.r * l.power, l.g * l.power, l.b * l.power, free || !dark ? 1 : 0); }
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
