// The pipeline:
//   shadow map -> mirrored low-res world -> low-res G-buffer -> deferred light + outlines
//   -> bloom -> full-res glyph composite -> full-res strokes (grass, needles, rain, sparks, trails)
import * as THREE from 'three';
import { clamp, hypot2 } from '../core/math';
import { GROUND_BY_ID, MATS, MAT_BY_ID } from '../world/materials';
import { F, Realm, SHAPE_ID, SHAPES, TREE_KINDS, TREE_DIM } from '../world/realm';
import { clipmap, treeTemplates, unitShapes } from './geometry';
import { makeGlyphAtlas } from './glyphs';
import * as S from './glsl';

export interface Env {
  sunDir: THREE.Vector3; sunCol: THREE.Vector3; moonDir: THREE.Vector3;
  ambSky: THREE.Vector3; ambGround: THREE.Vector3;
  fog: THREE.Vector4; fogSun: THREE.Vector3; night: number; stars: number; wet: number; rain: number; precip: number;
  wind: THREE.Vector3; shadow: boolean;
}
export interface CamState { x: number; y: number; z: number; yaw: number; pitch: number; dist: number; fov: number }
export interface PLight { x: number; y: number; z: number; r: number; g: number; b: number; power: number; radius: number }
export interface Quality { scale: number; cell: number; grass: number; shadows: boolean; reflections: boolean; far: number }

const CH = 48; // chunk size in metres
const GREY = 512; // flag bit: dynamic part (skips static patterns & cutaway)

interface Chunk { cx: number; cz: number; meshes: { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; n: number; n1: number; n2: number }[]; ids: number[]; }

export class Renderer {
  gl: THREE.WebGLRenderer;
  q: Quality = { scale: 2, cell: 8, grass: 1, shadows: true, reflections: true, far: 420 };
  // shared uniforms: every material references these same objects
  u: Record<string, THREE.IUniform> = {};
  private scene = new THREE.Scene(); private strokes = new THREE.Scene(); private strokesAdd = new THREE.Scene(); private fs = new THREE.Scene(); private ghostScene = new THREE.Scene();
  private dummy = new THREE.Camera();
  private fsMesh: THREE.Mesh;
  private rtG!: THREE.WebGLRenderTarget; private rtLit!: THREE.WebGLRenderTarget; private rtR!: THREE.WebGLRenderTarget; private rtRL!: THREE.WebGLRenderTarget; private rtB1!: THREE.WebGLRenderTarget; private rtB2!: THREE.WebGLRenderTarget; private rtGhost!: THREE.WebGLRenderTarget;
  private rtS: THREE.WebGLRenderTarget;
  private mLight: THREE.RawShaderMaterial; private mBloom: THREE.RawShaderMaterial; private mComp: THREE.RawShaderMaterial;
  private mTerrain: THREE.RawShaderMaterial; private mWater: THREE.RawShaderMaterial; private mPart: THREE.RawShaderMaterial; private mCloth: THREE.RawShaderMaterial; private mTree: THREE.RawShaderMaterial;
  private shapes = unitShapes();
  private realm!: Realm;
  private tHeight!: THREE.DataTexture; private tKind!: THREE.DataTexture; private tFire!: THREE.DataTexture;
  private hwData!: Float32Array; private fireData!: Uint8Array;
  private terrain: THREE.Mesh[] = []; private terrainGeo = new Map<string, THREE.BufferGeometry>();
  private chunks = new Map<number, Chunk>(); private chunkParts = new Map<number, number[]>();
  private partSlot = new Map<number, { geo: THREE.InstancedBufferGeometry; slot: number }>();
  private treeChunks = new Map<number, number[]>(); private treeMeshes: { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; a: Float32Array; b: Float32Array; sm: THREE.Mesh; sA: Float32Array; sB: Float32Array; }[] = [];
  private treeDirty = true; private lastTree = { x: 1e9, z: 1e9 };
  dyn: DynBatch; ghosts: DynBatch;
  private grass: THREE.Mesh[] = [];
  private rain: THREE.Mesh;
  particles: ParticleSystem;
  ribbons: RibbonSystem;
  W = 1; H = 1; cw = 8; chh = 14; cols = 1; rows = 1;
  cam: CamState = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.9, dist: 22, fov: 0.7 };
  camPos = new THREE.Vector3(); right = new THREE.Vector3(); up = new THREE.Vector3(); fwd = new THREE.Vector3();
  vp = new THREE.Matrix4(); proj = new THREE.Matrix4(); view = new THREE.Matrix4();
  private frustum = new THREE.Frustum();
  fx = { hurt: 0, desat: 0, flash: 0, flashCol: new THREE.Vector3(1, 1, 1), shake: 0 };
  private litCount = 0;
  stats = { calls: 0, tris: 0 };
  /** build every chunk in range at once (previews) */
  eager = false;

  constructor(public canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.gl.autoClear = false; this.gl.info.autoReset = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.toneMapping = THREE.NoToneMapping;
    const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4(), v2 = () => new THREE.Vector2(), m4 = () => new THREE.Matrix4();
    const U = (n: string, v: any) => (this.u[n] = { value: v });
    U('uVP', m4()); U('uCam', v3()); U('uTime', 0); U('uFocus', v3()); U('uPass', 0); U('uClip', v4()); U('uWorld', v4()); U('uWind', new THREE.Vector3(0.7, 0.7, 0.3)); U('uNight', 0);
    U('tHeight', null); U('tKind', null); U('tFire', null); U('tPal', this.palette());
    U('uPlayer', v4()); U('uInside', 0); U('uCutY', 1e9); U('uGrid', v2()); U('uInterior', 0);
    U('uLP', Array.from({ length: S.MAXL }, v4)); U('uLC', Array.from({ length: S.MAXL }, v4)); U('uLN', 0);
    U('uSunDir', v3()); U('uSunCol', v3()); U('uAmbSky', v3()); U('uAmbGround', v3()); U('uFog', v4()); U('uFogSun', v3()); U('tShadow', null); U('uShadowVP', m4()); U('uShadowOn', 0);
    U('g0', null); U('g1', null); U('gD', null); U('tRefl', null); U('uInvVP', m4()); U('uReflY', v4()); U('uStars', 0); U('uWetness', 0); U('uMoonDir', v3());
    U('gDepth', null); U('uDz', v4()); U('uNF', new THREE.Vector2(0.5, 1200)); U('uPxRes', v2()); U('tAtlas', makeGlyphAtlas());
    U('uPush', Array.from({ length: 8 }, v4)); U('uGCenter', v2()); U('uGFwd', v2()); U('uGrassOn', 1); U('uRain', v4());
    U('uTreeA', Array.from({ length: 64 }, v4)); U('uTreeB', Array.from({ length: 64 }, v2));

    const mat = (vs: string, fs: string, extra: Record<string, THREE.IUniform> = {}, o: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.u, ...extra }, side: THREE.DoubleSide, ...o });
    this.mTerrain = mat(S.TERRAIN_VS, S.TERRAIN_FS, { uIsWater: { value: 0 } });
    this.mWater = mat(S.TERRAIN_VS, S.TERRAIN_FS, { uIsWater: { value: 1 } });
    this.mPart = mat(S.PART_VS, S.PART_FS, { uCloth: { value: 0 } });
    this.mCloth = mat(S.PART_VS, S.PART_FS, { uCloth: { value: 1 } });
    this.mTree = mat(S.TREE_VS, S.TREE_FS);
    const pass = { depthTest: false, depthWrite: false };
    this.mLight = mat(S.FS_VS, S.LIGHT_FS, {}, pass);
    this.mBloom = mat(S.FS_VS, S.BLOOM_FS, { t: { value: null }, uDir: { value: v2() }, uThresh: { value: 0 } }, pass);
    const fine = [0, 0]; for (const m of MAT_BY_ID) if (m.fine) fine[m.id >> 5] |= 1 << (m.id & 31);
    this.mComp = mat(S.FS_VS, S.COMPOSITE_FS, { tLit: { value: null }, tBloom: { value: null }, tGhost: { value: null }, uShift: { value: v2() }, uCell: { value: v2() }, uOrg: { value: v2() }, uFx: { value: v4() }, uRes: { value: v2() }, uFine: { value: new Uint32Array(fine.map((v) => v >>> 0)) }, uFlashCol: { value: v3() }, uAscii: { value: 1 } }, pass);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.fsMesh = new THREE.Mesh(tri, this.mLight); this.fsMesh.frustumCulled = false; this.fs.add(this.fsMesh);

    this.rtS = new THREE.WebGLRenderTarget(1024, 1024, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    this.rtS.depthTexture = this.depthTex(1024, 1024);
    this.u.tShadow.value = this.rtS.depthTexture;

    // trees
    const tt = treeTemplates();
    for (const k of TREE_KINDS) {
      const t = tt[k], MAX = k === 'giant' ? 64 : 900;
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', t.solid.attributes.position); g.setAttribute('normal', t.solid.attributes.normal); g.setAttribute('color', t.solid.attributes.color);
      const a = new Float32Array(MAX * 4), b = new Float32Array(MAX * 2);
      g.setAttribute('iTree', new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iTree2', new THREE.InstancedBufferAttribute(b, 2).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
      const mesh = this.add(this.scene, new THREE.Mesh(g, this.mTree));
      // strokes: one non-instanced template (4 verts per stroke), instanced per tree through gl_InstanceID + uniforms
      const n = t.strokes.w.length, pos = new Float32Array(n * 12), A = new Float32Array(n * 12), B = new Float32Array(n * 12), C = new Float32Array(n * 16), idx = new Uint32Array(n * 6);
      for (let i = 0; i < n; i++) { for (let v = 0; v < 4; v++) { const o = i * 4 + v; pos.set([v & 1 ? 1 : -1, v >> 1, 0], o * 3); for (let c = 0; c < 3; c++) { A[o * 3 + c] = t.strokes.a[i * 3 + c]; B[o * 3 + c] = t.strokes.b[i * 3 + c]; C[o * 4 + c] = t.strokes.c[i * 3 + c]; } C[o * 4 + 3] = t.strokes.w[i]; } idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); }
      const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('sA', new THREE.BufferAttribute(A, 3)); sg.setAttribute('sB', new THREE.BufferAttribute(B, 3)); sg.setAttribute('sC', new THREE.BufferAttribute(C, 4)); sg.setIndex(new THREE.BufferAttribute(idx, 1)); sg.instanceCount = 0;
      const sA = new Float32Array(64 * 4), sB = new Float32Array(64 * 2);
      const sm = this.add(this.strokes, new THREE.Mesh(sg, mat(S.TSTROKE_VS, S.TSTROKE_FS, { uTreeA: { value: sA }, uTreeB: { value: sB } }, { transparent: true })));
      this.treeMeshes.push({ mesh, geo: g, a, b, sm, sA, sB });
    }
    // grass rings
    const bg = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 0.5, 0, 1, 0.5, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]); return g; };
    for (let i = 0; i < 3; i++) this.grass.push(this.add(this.strokes, new THREE.Mesh(bg(), mat(S.GRASS_VS, S.GRASS_FS, { uRing: { value: v3() } }, { transparent: true }))));
    const rg = new THREE.InstancedBufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); rg.setIndex([0, 1, 2, 2, 1, 3]); rg.instanceCount = 2600;
    this.rain = this.add(this.strokesAdd, new THREE.Mesh(rg, mat(S.RAIN_VS, S.RAIN_FS, {}, { transparent: true, depthWrite: false, depthTest: false })));
    this.dyn = new DynBatch(this.shapes, this.mPart, this.scene, GREY);
    this.ghosts = new DynBatch(this.shapes, mat(S.PART_VS, `${S.HEAD} flat in vec4 vC; flat in vec2 vM; flat in vec3 vS; in vec3 vW; in vec3 vN; in vec3 vL; uniform float uCloth; uniform sampler2D gD; out vec4 o; void main(){ if(gl_FragCoord.z>texelFetch(gD,ivec2(gl_FragCoord.xy),0).r+.0004) discard; o=vec4(vC.rgb,vM.x); }`, { uCloth: { value: 0 } }, { depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), this.ghostScene, GREY);
    this.particles = new ParticleSystem(mat(S.PART_SYS_VS, S.PART_SYS_FS, {}, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), this.strokesAdd);
    this.ribbons = new RibbonSystem((dash) => mat(S.RIBBON_VS, S.RIBBON_FS, { uDash: { value: dash } }, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), this.strokesAdd);
    this.resize();
  }
  private add<T extends THREE.Mesh>(s: THREE.Scene, m: T): T { m.frustumCulled = false; m.matrixAutoUpdate = false; s.add(m); return m; }
  private depthTex(w: number, h: number) { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; return d; }
  private palette() {
    const d = new Uint8Array(64 * 4 * 4); const px = (i: number, r: number, c: number, a: number) => d.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, a], (r * 64 + i) * 4);
    GROUND_BY_ID.forEach((g, i) => { px(i, 0, g.color, MATS[g.mat].id); px(i, 1, g.color2, Math.round(g.blades * 255)); px(i, 2, g.blade, Math.round(g.bladeH * 127)); px(i, 3, g.blade2, 0); });
    const t = new THREE.DataTexture(d, 64, 4); t.needsUpdate = true; return t;
  }

  resize() {
    const css = [this.canvas.clientWidth || innerWidth, this.canvas.clientHeight || innerHeight], dpr = Math.min(devicePixelRatio || 1, this.q.scale);
    this.W = Math.max(64, Math.round(css[0] * dpr)); this.H = Math.max(64, Math.round(css[1] * dpr));
    this.gl.setPixelRatio(1); this.gl.setSize(this.W, this.H, false);
    this.cw = Math.max(4, Math.round((this.q.cell * (dpr < 1.4 ? 0.76 : 1)) / 2) * 2); this.chh = Math.round((this.cw * 1.75) / 2) * 2;
    // the buffer is padded by two coarse cells so the glyph grid can slide with the world
    this.cols = (Math.ceil(this.W / this.cw) + 2) * 2; this.rows = (Math.ceil(this.H / this.chh) + 2) * 2;
    for (const r of [this.rtG, this.rtLit, this.rtR, this.rtRL, this.rtB1, this.rtB2, this.rtGhost]) r?.dispose();
    const mk = (w: number, h: number, count = 1, depth = false, filter: THREE.MagnificationTextureFilter = THREE.NearestFilter) => { const r = new THREE.WebGLRenderTarget(w, h, { count, minFilter: filter as any, magFilter: filter, depthBuffer: depth, generateMipmaps: false }); if (depth) r.depthTexture = this.depthTex(w, h); return r; };
    this.rtG = mk(this.cols, this.rows, 2, true); this.rtLit = mk(this.cols, this.rows); this.rtGhost = mk(this.cols, this.rows);
    const w2 = this.cols >> 1, h2 = this.rows >> 1;
    this.rtR = mk(w2, h2, 2, true); this.rtRL = mk(w2, h2, 1, false, THREE.LinearFilter); this.rtB1 = mk(w2, h2, 1, false, THREE.LinearFilter); this.rtB2 = mk(w2, h2, 1, false, THREE.LinearFilter);
  }

  // ------------------------------------------------------------------ realm data
  setRealm(r: Realm) {
    this.realm = r;
    for (const t of [this.tHeight, this.tKind, this.tFire]) t?.dispose();
    this.hwData = new Float32Array(r.hn * r.hn * 2); this.fireData = new Uint8Array(r.hn * r.hn * 2);
    for (let i = 0; i < r.height.length; i++) { this.hwData[i * 2] = r.height[i]; this.hwData[i * 2 + 1] = r.water[i]; this.fireData[i * 2] = r.burnt[i]; this.fireData[i * 2 + 1] = r.flame[i]; }
    this.tHeight = new THREE.DataTexture(this.hwData, r.hn, r.hn, THREE.RGFormat, THREE.FloatType); this.tKind = new THREE.DataTexture(r.kind, r.kn, r.kn, THREE.RedFormat, THREE.UnsignedByteType); this.tFire = new THREE.DataTexture(this.fireData, r.hn, r.hn, THREE.RGFormat, THREE.UnsignedByteType);
    for (const t of [this.tHeight, this.tKind, this.tFire]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; this.gl.initTexture(t); }
    this.u.tHeight.value = this.tHeight; this.u.tKind.value = this.tKind; this.u.tFire.value = this.tFire;
    this.u.uWorld.value.set(r.half, r.hs, r.hn, r.kn); this.u.uInterior.value = r.interior ? 1 : 0;
    for (const m of this.terrain) this.scene.remove(m);
    const key = r.interior ? 'i' : 'o';
    if (!this.terrainGeo.has(key)) this.terrainGeo.set(key, r.interior ? clipmap(1, 48, 2) : clipmap(2, 64, 5));
    const g = this.terrainGeo.get(key)!;
    this.terrain = [this.add(this.scene, new THREE.Mesh(g, this.mTerrain)), this.add(this.scene, new THREE.Mesh(g, this.mWater))];
    for (const c of this.chunks.values()) this.dropChunk(c);
    this.chunks.clear(); this.chunkParts.clear(); this.partSlot.clear(); this.treeChunks.clear();
    for (let i = 0; i < r.parts.n; i++) { const k = this.key(r.parts.pos[i * 3], r.parts.pos[i * 3 + 2]); const l = this.chunkParts.get(k); if (l) l.push(i); else this.chunkParts.set(k, [i]); }
    for (let i = 0; i < r.trees.n; i++) { const k = this.key(r.trees.x[i], r.trees.z[i]); const l = this.treeChunks.get(k); if (l) l.push(i); else this.treeChunks.set(k, [i]); }
    this.treeDirty = true;
  }
  private key(x: number, z: number) { return (Math.floor(z / CH) + 200) * 1000 + Math.floor(x / CH) + 200; }

  private sub(t: THREE.DataTexture, x: number, y: number, w: number, h: number, stride: number, fmt: number, type: number, data: Float32Array | Uint8Array, k: number) {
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
    if (what.kind) { const m = r.kn, ax = clamp(Math.floor(x0 + r.half), 0, m - 1), az = clamp(Math.floor(z0 + r.half), 0, m - 1), bx = clamp(Math.ceil(x1 + r.half), 0, m - 1), bz = clamp(Math.ceil(z1 + r.half), 0, m - 1); this.sub(this.tKind, ax, az, bx - ax + 1, bz - az + 1, m, gl.RED, gl.UNSIGNED_BYTE, r.kind, 1); }
  }

  // ------------------------------------------------------------------ static part chunks
  private dropChunk(c: Chunk) { for (const m of c.meshes) { this.scene.remove(m.mesh); m.geo.dispose(); } for (const i of c.ids) this.partSlot.delete(i); }
  private buildChunk(k: number): Chunk {
    const p = this.realm.parts, ids = (this.chunkParts.get(k) ?? []).filter((i) => !(p.flags[i] & F.DEAD));
    const c: Chunk = { cx: ((k % 1000) - 200 + 0.5) * CH, cz: (Math.floor(k / 1000) - 200 + 0.5) * CH, meshes: [], ids };
    const by: number[][] = SHAPES.map(() => []);
    for (const i of ids) by[p.shape[i]].push(i);
    by.forEach((list, sh) => {
      if (!list.length) return;
      const size = (i: number) => Math.max(p.scl[i * 3], p.scl[i * 3 + 1], p.scl[i * 3 + 2]);
      list.sort((a, b) => size(b) - size(a));
      const n = list.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.shapes[sh].attributes.position); g.setAttribute('normal', this.shapes[sh].attributes.normal);
      const pos = new Float32Array(n * 3), scl = new Float32Array(n * 3), qt = new Float32Array(n * 4), col = new Uint8Array(n * 4), meta = new Float32Array(n * 2);
      list.forEach((i, s) => { for (let a = 0; a < 3; a++) { pos[s * 3 + a] = p.pos[i * 3 + a]; scl[s * 3 + a] = p.scl[i * 3 + a]; } for (let a = 0; a < 4; a++) { qt[s * 4 + a] = p.quat[i * 4 + a]; col[s * 4 + a] = p.col[i * 4 + a]; } meta[s * 2] = p.bld[i]; meta[s * 2 + 1] = p.flags[i] & 127; this.partSlot.set(i, { geo: g, slot: s }); });
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('iScl', new THREE.InstancedBufferAttribute(scl, 3)); g.setAttribute('iQuat', new THREE.InstancedBufferAttribute(qt, 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 4, true)); g.setAttribute('iMeta', new THREE.InstancedBufferAttribute(meta, 2)); g.instanceCount = n;
      let n1 = 0, n2 = 0; for (const i of list) { const s = size(i); if (s > 1.3) n1++; if (s > 4) n2++; }
      c.meshes.push({ mesh: this.add(this.scene, new THREE.Mesh(g, sh === SHAPE_ID.cloth ? this.mCloth : this.mPart)), geo: g, n, n1, n2 });
    });
    return c;
  }
  /** A part died: hide it without rebuilding the chunk. */
  hidePart(i: number) { const s = this.partSlot.get(i); if (!s) return; const a = s.geo.attributes.iScl as THREE.InstancedBufferAttribute; (a.array as Float32Array).fill(0, s.slot * 3, s.slot * 3 + 3); a.addUpdateRange(s.slot * 3, 3); a.needsUpdate = true; }
  /** A part was rebuilt. */
  showPart(i: number) { const s = this.partSlot.get(i); const p = this.realm.parts; if (!s) { const k = this.key(p.pos[i * 3], p.pos[i * 3 + 2]), c = this.chunks.get(k); if (c) { this.dropChunk(c); this.chunks.delete(k); } return; } const a = s.geo.attributes.iScl as THREE.InstancedBufferAttribute; (a.array as Float32Array).set(p.scl.subarray(i * 3, i * 3 + 3), s.slot * 3); a.addUpdateRange(s.slot * 3, 3); a.needsUpdate = true; }
  /** Blacken a part (burning building). */
  charPart(i: number) { const s = this.partSlot.get(i); const p = this.realm.parts; for (let c = 0; c < 3; c++) p.col[i * 4 + c] *= 0.35; if (!s) return; const a = s.geo.attributes.iCol as THREE.InstancedBufferAttribute; for (let c = 0; c < 3; c++) (a.array as Uint8Array)[s.slot * 4 + c] = p.col[i * 4 + c]; a.addUpdateRange(s.slot * 4, 4); a.needsUpdate = true; }
  /** New parts were appended to the realm at runtime (construction). */
  addedParts(from: number) { const p = this.realm.parts, touched = new Set<number>(); for (let i = from; i < p.n; i++) { const k = this.key(p.pos[i * 3], p.pos[i * 3 + 2]); const l = this.chunkParts.get(k); if (l) l.push(i); else this.chunkParts.set(k, [i]); touched.add(k); } for (const k of touched) { const c = this.chunks.get(k); if (c) { this.dropChunk(c); this.chunks.delete(k); } } }
  treesChanged() { this.treeDirty = true; }

  private stream(cx: number, cz: number) {
    const far = this.realm.interior ? 90 : this.q.far, R = Math.ceil(far / CH), bx = Math.floor(cx / CH), bz = Math.floor(cz / CH);
    let built = 0;
    for (let ring = 0; ring <= R && built < 3; ring++) for (let j = -ring; j <= ring && built < 3; j++) for (let i = -ring; i <= ring && built < 3; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      const k = (bz + j + 200) * 1000 + bx + i + 200;
      if (this.chunks.has(k) || !this.chunkParts.has(k)) continue;
      this.chunks.set(k, this.buildChunk(k)); if (ring > 2 && !this.eager) built++;
    }
    for (const [k, c] of this.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > far + CH * 2) { this.dropChunk(c); this.chunks.delete(k); }
    // trees
    if (this.treeDirty || hypot2(cx - this.lastTree.x, cz - this.lastTree.z) > 10) {
      this.treeDirty = false; this.lastTree = { x: cx, z: cz };
      const T = this.realm.trees, near: [number, number][][] = TREE_KINDS.map(() => []);
      const TR = Math.min(far, 260), r2 = Math.ceil(TR / CH);
      for (let j = -r2; j <= r2; j++) for (let i = -r2; i <= r2; i++) { const l = this.treeChunks.get((bz + j + 200) * 1000 + bx + i + 200); if (l) for (const t of l) if (T.state[t] !== 2) { const d = hypot2(T.x[t] - cx, T.z[t] - cz); if (d < (T.kind[t] === 7 ? 600 : TR)) near[T.kind[t]].push([d, t]); } }
      near.forEach((l, k) => {
        const m = this.treeMeshes[k]; const max = m.a.length / 4; l.sort((a, b) => a[0] - b[0]); const n = Math.min(max, l.length);
        for (let s = 0; s < n; s++) { const t = l[s][1]; m.a.set([T.x[t], T.y[t], T.z[t], T.s[t]], s * 4); m.b.set([T.yaw[t], T.state[t]], s * 2); }
        for (const q of ['iTree', 'iTree2']) m.geo.attributes[q].needsUpdate = true; m.geo.instanceCount = n;
        const sn = Math.min(64, l.filter((e) => e[0] < 75).length); m.sA.set(m.a.subarray(0, sn * 4)); m.sB.set(m.b.subarray(0, sn * 2)); (m.sm.geometry as THREE.InstancedBufferGeometry).instanceCount = sn; m.sm.visible = sn > 0; m.mesh.visible = n > 0;
      });
    }
  }
  private cull(maxD: number, shadow = false) {
    const c0 = this.u.uFocus.value as THREE.Vector3, sph = new THREE.Sphere();
    for (const c of this.chunks.values()) {
      const d = Math.max(0, hypot2(c.cx - c0.x, c.cz - c0.z) - CH * 0.7); sph.center.set(c.cx, c0.y + 6, c.cz); sph.radius = CH * 0.71 + 26;
      const vis = d < maxD && (shadow || this.frustum.intersectsSphere(sph));
      for (const m of c.meshes) { const n = d < 70 ? m.n : d < 170 ? m.n1 : m.n2; m.mesh.visible = vis && n > 0; m.geo.instanceCount = n; }
    }
  }

  // ------------------------------------------------------------------ camera
  private setupCamera(time: number) {
    const c = this.cam, sh = this.fx.shake;
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    this.fwd.set(-Math.sin(c.yaw) * cp, -sp, -Math.cos(c.yaw) * cp); this.right.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); this.up.crossVectors(this.right, this.fwd);
    const f = new THREE.Vector3(c.x, c.y, c.z);
    if (sh > 0) f.addScaledVector(this.right, Math.sin(time * 71) * sh * 0.5).addScaledVector(this.up, Math.cos(time * 57) * sh * 0.5);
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

  private draw(scene: THREE.Scene, rt: THREE.WebGLRenderTarget | null, clear = true) { this.gl.setRenderTarget(rt); if (clear) { this.gl.setClearColor(0x000000, 0); this.gl.clear(true, true, false); } this.gl.render(scene, this.dummy); }
  private quad(m: THREE.RawShaderMaterial, rt: THREE.WebGLRenderTarget | null) { this.fsMesh.material = m; this.gl.setRenderTarget(rt); this.gl.render(this.fs, this.dummy); }

  // ------------------------------------------------------------------ frame
  render(time: number, env: Env, lights: PLight[], o: { player?: { x: number; y: number; z: number }; inside: number; pushers: { x: number; y: number; z: number; r: number }[]; reflectY: number | null }) {
    this.gl.info.reset();
    const u = this.u, c = this.cam; this.setupCamera(time);
    u.uTime.value = time % 3600; u.uFocus.value.set(c.x, c.y, c.z); u.uWind.value.copy(env.wind); u.uNight.value = env.night;
    u.uSunDir.value.copy(env.sunDir); u.uSunCol.value.copy(env.sunCol); u.uMoonDir.value.copy(env.moonDir); u.uAmbSky.value.copy(env.ambSky); u.uAmbGround.value.copy(env.ambGround); u.uFog.value.copy(env.fog); u.uFogSun.value.copy(env.fogSun); u.uStars.value = env.stars; u.uWetness.value = env.wet;
    u.uInside.value = o.inside; u.uCutY.value = o.player ? o.player.y + 1.25 : 1e9; if (o.player) u.uPlayer.value.set(o.player.x, o.player.y, o.player.z, 2.6); else u.uPlayer.value.w = 0;
    u.uPxRes.value.set(this.W, this.H); u.uRain.value.set(env.rain, env.precip, 0, 0);
    for (let i = 0; i < 8; i++) { const p = o.pushers[i]; if (p) u.uPush.value[i].set(p.x, p.z, p.y, p.r); else u.uPush.value[i].w = 0; }
    this.pickLights(lights);

    // projections: the G-buffer is slightly larger than the screen and its camera snaps to the glyph grid
    const near = c.dist > 40 ? 1.5 : 0.5, farP = 1500, asp = this.W / this.H, th = Math.tan(c.fov / 2);
    u.uNF.value.set(near, farP);
    this.proj.makePerspective(-near * th * asp, near * th * asp, near * th, -near * th, near, farP); this.lookMatrix(this.view, this.camPos); this.vp.multiplyMatrices(this.proj, this.view);
    const fw = this.cw / 2, fh = this.chh / 2, ux = (2 * c.dist * th * asp * this.cw) / this.W, uy = (2 * c.dist * th * this.chh) / this.H; // world size of one coarse cell at the focus
    const a = this.camPos.dot(this.right) / ux, b = this.camPos.dot(this.up) / uy, sa = Math.floor(a), sb = Math.floor(b), da = a - sa, db = b - sb;
    const snap = this.camPos.clone().addScaledVector(this.right, -da * ux).addScaledVector(this.up, -db * uy);
    const shiftX = da * this.cw, shiftY = db * this.chh, ex = (this.cols * fw) / this.W, ey = (this.rows * fh) / this.H;
    const gProj = new THREE.Matrix4().makePerspective(-near * th * asp, near * th * asp * (2 * ex - 1), near * th * (2 * ey - 1), -near * th, near, farP);
    const gView = new THREE.Matrix4(); this.lookMatrix(gView, snap); const gVP = new THREE.Matrix4().multiplyMatrices(gProj, gView);

    this.stream(c.x, c.z);
    const step = this.realm.interior ? 2 : 32; u.uGrid.value.set(Math.round(c.x / step) * step, Math.round(c.z / step) * step);
    this.dyn.flush(); this.ghosts.flush();

    // 1. shadows
    const sOn = env.shadow && this.q.shadows; u.uShadowOn.value = sOn ? 1 : 0;
    if (sOn) {
      const R = clamp(c.dist * 1.9, 34, 150), z = env.sunDir, sx = new THREE.Vector3(0, 1, 0).cross(z).normalize(), sy = new THREE.Vector3().crossVectors(z, sx), tx = (2 * R) / 1024;
      const f = new THREE.Vector3(c.x, c.y, c.z).addScaledVector(new THREE.Vector3(this.fwd.x, 0, this.fwd.z), c.dist * 0.35); const fx = Math.round(f.dot(sx) / tx) * tx, fy = Math.round(f.dot(sy) / tx) * tx, fz = f.dot(z);
      const v = new THREE.Matrix4().set(sx.x, sx.y, sx.z, -fx, sy.x, sy.y, sy.z, -fy, z.x, z.y, z.z, -fz, 0, 0, 0, 1), pr = new THREE.Matrix4().makeOrthographic(-R, R, R, -R, -160, 160);
      u.uShadowVP.value.multiplyMatrices(pr, v); u.uVP.value.copy(u.uShadowVP.value); u.uPass.value = 1; u.uClip.value.w = 0; u.tShadow.value = null; u.uCam.value.copy(this.camPos);
      this.cull(R + 20, true); this.draw(this.scene, this.rtS);
    }
    u.tShadow.value = this.rtS.depthTexture;

    // 2. mirrored world for the nearest water plane
    const refl = this.q.reflections && o.reflectY !== null; u.uReflY.value.set(o.reflectY ?? 0, refl ? 1 : 0, env.rain * (env.precip < 0.5 ? 1 : 0), 0);
    if (refl) {
      const L = o.reflectY!, M = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * L, 0, 0, 1, 0, 0, 0, 0, 1), rvp = new THREE.Matrix4().multiplyMatrices(gVP, M);
      u.uVP.value.copy(rvp); u.uPass.value = 2; u.uClip.value.set(0, L - 0.04, 0, 1); u.uCam.value.copy(snap); u.uCam.value.y = 2 * L - snap.y; u.tRefl.value = null;
      this.frustum.setFromProjectionMatrix(gVP); this.cull(120); this.terrain[1].visible = false; this.draw(this.scene, this.rtR); this.terrain[1].visible = true;
      this.setG(this.rtR); u.uInvVP.value.copy(rvp).invert(); u.uClip.value.w = 0; this.quad(this.mLight, this.rtRL);
    }
    u.tRefl.value = this.rtRL.texture; u.uClip.value.w = 0;

    // 3. main G-buffer + light
    u.uVP.value.copy(gVP); u.uPass.value = 0; u.uCam.value.copy(snap); this.frustum.setFromProjectionMatrix(gVP); this.cull(this.q.far); this.setG(null); this.draw(this.scene, this.rtG);
    this.setG(this.rtG); u.uInvVP.value.copy(gVP).invert(); this.quad(this.mLight, this.rtLit);
    this.draw(this.ghostScene, this.rtGhost);

    // 4. bloom
    const bu = this.mBloom.uniforms; bu.t.value = this.rtLit.texture; bu.uDir.value.set(1, 0); bu.uThresh.value = 0.62; this.quad(this.mBloom, this.rtB1); bu.t.value = this.rtB1.texture; bu.uDir.value.set(0, 1); bu.uThresh.value = 0; this.quad(this.mBloom, this.rtB2); bu.t.value = this.rtB2.texture; bu.uDir.value.set(2.4, 0); this.quad(this.mBloom, this.rtB1); bu.t.value = this.rtB1.texture; bu.uDir.value.set(0, 2.4); this.quad(this.mBloom, this.rtB2);

    // 5. glyph composite
    const cu = this.mComp.uniforms; cu.tLit.value = this.rtLit.texture; cu.tBloom.value = this.rtB2.texture; cu.tGhost.value = this.rtGhost.texture; cu.uShift.value.set(shiftX, shiftY); cu.uCell.value.set(this.cw, this.chh); cu.uOrg.value.set(sa, sb); cu.uFx.value.set(0.85, this.fx.hurt, this.fx.desat, this.fx.flash); cu.uFlashCol.value.copy(this.fx.flashCol); cu.uRes.value.set(this.W, this.H);
    this.gl.setRenderTarget(null); this.gl.clear(true, true, false); this.quad(this.mComp, null);

    // 6. strokes on top, true camera, depth-tested against the G-buffer
    u.uVP.value.copy(this.vp); u.uCam.value.copy(this.camPos); u.gDepth.value = this.rtG.depthTexture; u.uDz.value.set(shiftX, shiftY, fw, fh);
    this.layoutGrass();
    this.rain.visible = env.rain > 0.01; this.ribbons.flush(); this.particles.flush();
    this.gl.render(this.strokes, this.dummy); this.gl.render(this.strokesAdd, this.dummy);
    this.stats.calls = this.gl.info.render.calls; this.stats.tris = this.gl.info.render.triangles;
    u.gDepth.value = null; this.dyn.begin(); this.ghosts.begin();
  }
  private setG(rt: THREE.WebGLRenderTarget | null) { this.u.g0.value = rt?.textures[0] ?? null; this.u.g1.value = rt?.textures[1] ?? null; this.u.gD.value = rt?.depthTexture ?? null; }
  private layoutGrass() {
    const c = this.cam, d = c.dist, ga = this.q.grass; const s0 = d < 12 ? 0.12 : d < 18 ? 0.165 : d < 28 ? 0.23 : d < 45 ? 0.36 : 0.6;
    const N = 170, k = Math.sqrt(Math.max(0.05, ga)); const reach = Math.min(1.6, 1 / Math.tan(Math.max(0.35, c.pitch)));
    this.u.uGCenter.value.set(c.x + this.fwd.x * d * 0.18 * reach, c.z + this.fwd.z * d * 0.18 * reach); this.u.uGrassOn.value = 1;
    let cut = 0;
    this.grass.forEach((m, i) => { const s = (s0 * [1, 2.3, 5.6][i]) / k, n = Math.round(N * [1, 0.95, 0.9][i]); (m.material as THREE.RawShaderMaterial).uniforms.uRing.value.set(s, n, cut); cut = s * n * 0.5; (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n * n; m.visible = ga > 0.05; });
  }
  private pickLights(ls: PLight[]) {
    const c = this.cam; const s = ls.map((l) => { const d = Math.hypot(l.x - c.x, l.z - c.z); return { l, d, k: (l.power * l.radius) / (6 + d * d * 0.05) }; }).filter((e) => e.d < e.l.radius + 60 + c.dist).sort((a, b) => b.k - a.k); const n = Math.min(S.MAXL, s.length);
    for (let i = 0; i < n; i++) { const l = s[i].l; const e = i > S.MAXL - 5 ? 1 - (i - (S.MAXL - 5)) / 6 : 1; this.u.uLP.value[i].set(l.x, l.y, l.z, l.radius); this.u.uLC.value[i].set(l.r * l.power * e, l.g * l.power * e, l.b * l.power * e, 1); }
    this.u.uLN.value = n; this.litCount = n;
  }
  get lightCount() { return this.litCount; }
}

// ====================================================================== dynamic instanced parts (characters, debris, projectiles)
export class DynBatch {
  private b: { geo: THREE.InstancedBufferGeometry; mesh: THREE.Mesh; pos: Float32Array; scl: Float32Array; qt: Float32Array; col: Uint8Array; meta: Float32Array; n: number }[] = [];
  constructor(shapes: THREE.BufferGeometry[], mat: THREE.Material, scene: THREE.Scene, private flag: number, cap = 1600) {
    shapes.forEach((s, i) => {
      const C = i === SHAPE_ID.box || i === SHAPE_ID.taper || i === SHAPE_ID.sphere || i === SHAPE_ID.cyl || i === SHAPE_ID.cone ? cap : 256;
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
    e.col[i * 4] = (color >> 16) & 255; e.col[i * 4 + 1] = (color >> 8) & 255; e.col[i * 4 + 2] = color & 255; e.col[i * 4 + 3] = mat; e.meta[i * 2] = id; e.meta[i * 2 + 1] = flags | this.flag;
  }
  flush() { for (const e of this.b) { e.geo.instanceCount = e.n; e.mesh.visible = e.n > 0; if (!e.n) continue; for (const [k, s] of [['iPos', 3], ['iScl', 3], ['iQuat', 4], ['iCol', 4], ['iMeta', 2]] as const) { const a = e.geo.attributes[k] as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, e.n * s); a.needsUpdate = true; } } }
}

// ====================================================================== particles
export interface PSpawn { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life?: number; size?: number; color?: number; glyph?: number; grav?: number; drag?: number; streak?: number; alpha?: number; grow?: number; bright?: number }
export class ParticleSystem {
  static MAX = 1800;
  private p = new Float32Array(ParticleSystem.MAX * 16); private head = 0; private a = new Float32Array(ParticleSystem.MAX * 4); private b = new Float32Array(ParticleSystem.MAX * 4); private c = new Float32Array(ParticleSystem.MAX * 4); private geo = new THREE.InstancedBufferGeometry(); private n = 0;
  constructor(mat: THREE.Material, scene: THREE.Scene) {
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
  constructor(mk: (dash: number) => THREE.Material, scene: THREE.Scene) {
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
void TREE_DIM;
