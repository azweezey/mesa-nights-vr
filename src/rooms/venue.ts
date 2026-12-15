// 10-14 Venue: round glossy black stage under nested amber deco arches, raked curved seating with teal aisle edges,
// balcony rails lit teal. Build sequence while the camera orbits: work lights -> truss, line arrays, gear pop in ->
// arches glow row by row -> the crowd fills -> blue beams and warm god rays through haze.
import * as THREE from 'three';
import { std, glow, box, block, cyl, group, ramp, clamp01, canvasTex, plane } from '../kit';
import { model, bakePose, type Ctx, type HumanKind } from '../assets';
import { popScale } from '../fx/pop-in';
import { STAGE } from '../camera';

const N_ARCH = 10, ARCH_Z0 = -126, ARCH_STEP = 3.6;
const archW = (i: number) => 13 + i * 1.3, archH = (i: number) => 9 + i * 0.62;
const rowR0 = 8.6, rowStep = 0.95, ROWS = 14;
const rake = (r: number) => Math.max(0, (r - rowR0) * 0.36);

function band(i: number, mat: THREE.Material) {
  // half-elliptic vault band: a partial cylinder scaled to w x h, length ARCH_STEP
  const g = new THREE.CylinderGeometry(1, 1, ARCH_STEP - 0.25, 64, 1, true, -Math.PI / 2, Math.PI);
  g.rotateX(-Math.PI / 2); g.scale(archW(i), archH(i), 1);
  const m = new THREE.Mesh(g, mat); m.position.set(STAGE.x, 0, ARCH_Z0 + i * ARCH_STEP + ARCH_STEP / 2); return m;
}
function ring(i: number, mat: THREE.Material, outer = 0.45) {
  const w = archW(i), h = archH(i), n = 64, pts: THREE.Vector2[] = [], ow = outer < 0 ? archW(i + 1) - w : outer, oh = outer < 0 ? archH(i + 1) - h : outer * 0.78;
  for (let k = 0; k <= n; k++) { const a = Math.PI * k / n; pts.push(new THREE.Vector2(Math.cos(a) * (w + ow), Math.sin(a) * (h + oh))); }
  for (let k = n; k >= 0; k--) { const a = Math.PI * k / n; pts.push(new THREE.Vector2(Math.cos(a) * w, Math.sin(a) * h)); }
  const s = new THREE.Shape(pts);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); m.position.set(STAGE.x, 0, ARCH_Z0 + i * ARCH_STEP + ARCH_STEP - 0.1); return m;
}
function beamMat(color: string, power = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: 0 } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uAlpha; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float a = edge * pow(vY, ' + power.toFixed(1) + ') * uAlpha; gl_FragColor = vec4(uColor * a, a); }',
  });
}

export async function buildVenue(ctx: Ctx) {
  const { scene, mobile } = ctx; const root = group(scene);
  const S = STAGE;
  // floor + stage
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), std('#0c0a0a', 0.5)); floor.rotation.x = -Math.PI / 2; floor.position.set(S.x, 0.005, S.z); floor.receiveShadow = true; root.add(floor);
  const stageM = std('#050507', 0.08, 0.2, { envMapIntensity: 2 });
  cyl(root, 6, 6.1, 1.0, 96, stageM, S.x, 0.5, S.z);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.02, 0.03, 8, 128), glow('#f5c56b', 2.4)); rim.rotation.x = Math.PI / 2; rim.position.set(S.x, 1.0, S.z); root.add(rim);
  const rim2 = rim.clone(); rim2.position.y = 0.04; rim2.scale.setScalar(1.015); root.add(rim2);
  // nested amber arches (glow per row)
  const archMats: THREE.MeshStandardMaterial[] = [], ringMats: THREE.MeshBasicMaterial[] = [];
  const grad = canvasTex(32, 256, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#5a1d08'); gr.addColorStop(0.5, '#e07a2a'); gr.addColorStop(1, '#ffc078'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  for (let i = 0; i < N_ARCH; i++) {
    const am = new THREE.MeshStandardMaterial({ color: '#3a2216', roughness: 0.6, side: THREE.BackSide, emissive: new THREE.Color('#ffffff'), emissiveMap: grad, emissiveIntensity: 0 });
    archMats.push(am); root.add(band(i, am));
    const rm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb860'), transparent: true, opacity: 0 }); ringMats.push(rm); root.add(ring(i, rm));
    if (i < N_ARCH - 1) { const step = ring(i, am, -1); step.position.z += 0.02; (step.material as THREE.Material).side = THREE.DoubleSide; root.add(step); }
  }
  // audience-end wall with the doorway from marketing, closes the vault
  { const sh = new THREE.Shape([new THREE.Vector2(-30, 0), new THREE.Vector2(30, 0), new THREE.Vector2(30, 30), new THREE.Vector2(-30, 30)]); const hp = new THREE.Path([new THREE.Vector2(-4.5, 0), new THREE.Vector2(-4.5, 7.5), new THREE.Vector2(4.5, 7.5), new THREE.Vector2(4.5, 0)]); sh.holes.push(hp);
    const ew = new THREE.Mesh(new THREE.ShapeGeometry(sh), std('#0b0907', 0.9, 0, { side: THREE.DoubleSide })); ew.position.set(S.x, 0, ARCH_Z0 + N_ARCH * ARCH_STEP + 0.05); root.add(ew); }
  // back wall: gold curtain with a glow along its base, a door through to the green room
  const curtain = canvasTex(1024, 512, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 0.55 + 0.45 * Math.sin(x * 0.19) * Math.sin(x * 0.031 + 1); g.fillStyle = 'rgb(' + Math.round(170 * v + 40) + ',' + Math.round(90 * v + 20) + ',' + Math.round(30 * v + 8) + ')'; g.fillRect(x, 0, 1, h); } const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,200,120,.7)'); gr.addColorStop(0.3, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const curtM = new THREE.MeshStandardMaterial({ map: curtain, emissive: new THREE.Color('#ffffff'), emissiveMap: curtain, emissiveIntensity: 0.12, roughness: 1 });
  const halves: THREE.Mesh[] = [];
  for (const s of [-1, 1]) { const m = plane(root, archW(0), archH(0), curtM, S.x + s * archW(0) / 2, archH(0) / 2, ARCH_Z0 + 0.3); m.scale.x = 1; halves.push(m); }
  const bw = archW(0) + 2; for (const s of [-1, 1]) block(root, bw - 1.4, archH(0) + 2, 0.3, std('#0a0807', 0.9), S.x + s * (1.4 + (bw - 1.4) / 2), 0, ARCH_Z0 - 0.6);
  block(root, 2.8, archH(0) + 2 - 3.6, 0.3, std('#0a0807', 0.9), S.x, 3.6, ARCH_Z0 - 0.6);
  // curved raked seating (instanced), teal aisle edges
  const seatG = new THREE.BoxGeometry(0.5, 0.45, 0.5), seatM = std('#8a2c2a', 0.8);
  const seats: THREE.Matrix4[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const span = 1.25, aisles = [-0.75, -0.25, 0.25, 0.75];
  const standing: { x: number; y: number; z: number; ry: number }[] = [];
  for (let r = 0; r < ROWS; r++) {
    const R = rowR0 + r * rowStep, y = rake(R), n = Math.floor(R * span * 2 / 0.58);
    for (let k = 0; k <= n; k++) { const a = -span + (2 * span * k) / n; if (aisles.some(al => Math.abs(a - al) < 0.035)) continue;
      v.set(S.x + Math.sin(a) * R, y + 0.22, S.z + Math.cos(a) * R); e.set(0, a + Math.PI, 0); q.setFromEuler(e); seats.push(new THREE.Matrix4().compose(v, q, one));
      if ((k + r) % 2 === 0) standing.push({ x: v.x - Math.sin(a) * 0.25, y, z: v.z - Math.cos(a) * 0.25, ry: a + Math.PI }); }
  }
  const seatIM = new THREE.InstancedMesh(seatG, seatM, seats.length); seats.forEach((m, i) => seatIM.setMatrixAt(i, m)); seatIM.receiveShadow = true; root.add(seatIM);
  // stepped risers under the rows (annulus sectors extruded to each row's height)
  const riserM = std('#120d0c', 0.8);
  for (let r = 0; r < ROWS; r++) { const R = rowR0 + r * rowStep, R0 = R - rowStep / 2, R1 = R + rowStep / 2, n = 48, pts: THREE.Vector2[] = [];
    for (let k = 0; k <= n; k++) { const a = -span + 2 * span * k / n; pts.push(new THREE.Vector2(Math.sin(a) * R1, Math.cos(a) * R1)); }
    for (let k = n; k >= 0; k--) { const a = -span + 2 * span * k / n; pts.push(new THREE.Vector2(Math.sin(a) * R0, Math.cos(a) * R0)); }
    const sh = new THREE.Shape(pts);
    const gg = new THREE.ExtrudeGeometry(sh, { depth: rake(R) + 0.02, bevelEnabled: false, curveSegments: 4 }); gg.rotateX(Math.PI / 2); gg.translate(0, rake(R) + 0.02, 0);
    const m = new THREE.Mesh(gg, riserM); m.position.set(S.x, 0, S.z); m.scale.z = 1; m.receiveShadow = true; root.add(m); }
  const teal = glow('#2fb7b0', 2.4);
  const aisleLines: number[] = [];
  for (const al of aisles) for (const s of [-1, 1]) { const a = al + s * 0.035; for (let r = 0; r < ROWS; r++) { const R0 = rowR0 + r * rowStep - rowStep / 2, R1 = R0 + rowStep; aisleLines.push(S.x + Math.sin(a) * R0, rake(R0 + rowStep / 2) + 0.02, S.z + Math.cos(a) * R0, S.x + Math.sin(a) * R1, rake(R0 + rowStep / 2) + 0.02, S.z + Math.cos(a) * R1); } }
  const alG = new THREE.BufferGeometry(); alG.setAttribute('position', new THREE.Float32BufferAttribute(aisleLines, 3)); root.add(new THREE.LineSegments(alG, new THREE.LineBasicMaterial({ color: new THREE.Color('#2fb7b0').multiplyScalar(2.5) })));
  void teal;
  // balcony at the back of the room: dark fronts with teal-lit rails (ref 14)
  for (const [R, y] of [[20.6, 6.0], [19.2, 8.6]] as const) {
    const pts: THREE.Vector3[] = []; for (let k = 0; k <= 48; k++) { const a = -span + 2 * span * k / 48; pts.push(new THREE.Vector3(S.x + Math.sin(a) * R, y, S.z + Math.cos(a) * R)); }
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.045, 6), glow('#2fb7b0', 2.6)));
    const front = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.9, 96, 1, true, -span, span * 2), std('#0d0d12', 0.6, 0, { side: THREE.DoubleSide })); front.position.set(S.x, y - 0.5, S.z); root.add(front);
    const deck = new THREE.Mesh(new THREE.RingGeometry(R, R + 3, 96, 1, Math.PI / 2 - span, span * 2), std('#0d0d12', 0.8, 0, { side: THREE.DoubleSide })); deck.rotation.x = -Math.PI / 2; deck.position.set(S.x, y - 0.95, S.z); root.add(deck);
  }
  // build-up: work lights, truss ring, line arrays, gear
  const work: THREE.Object3D[] = [];
  for (const [x, z, ry] of [[-3.5, 2.8, 0.6], [3.5, 2.8, -0.6], [0, -3.8, Math.PI]] as const) { const f = await model('flood_lights', 2.4); f.position.set(S.x + x, 1.0, S.z + z); f.rotation.y = ry; root.add(f); work.push(f); }
  const workGlow = glow('#e8f0ff', 3);
  const trussM = std('#b9bdc4', 0.35, 1);
  const truss = group(root, S.x, 9, S.z);
  for (const dy of [0, 0.5]) { const t = new THREE.Mesh(new THREE.TorusGeometry(7, 0.05, 6, 96), trussM); t.rotation.x = Math.PI / 2; t.position.y = dy; truss.add(t); const t2 = t.clone(); t2.scale.setScalar(1.07); truss.add(t2); }
  for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; cyl(truss, 0.025, 0.025, 0.5, 4, trussM, Math.cos(a) * 7.25, 0.25, Math.sin(a) * 7.25); }
  const fixtures: THREE.Mesh[] = [];
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const f = cyl(truss, 0.13, 0.1, 0.3, 12, std('#16161a', 0.4, 0.5), Math.cos(a) * 7.1, -0.2, Math.sin(a) * 7.1); fixtures.push(f); }
  const arrays: THREE.Group[] = [];
  for (const s of [-1, 1]) { const g = group(root, S.x + s * 7.6, 8.6, S.z + 2.5); arrays.push(g);
    for (let k = 0; k < 9; k++) { const b = box(g, 1.1, 0.32, 0.6, std('#121214', 0.6), 0, -k * 0.34, 0); b.rotation.x = k * 0.035; box(g, 1.0, 0.24, 0.01, std('#26262a', 1), 0, -k * 0.34, 0.31); } }
  const gear: THREE.Object3D[] = [];
  for (const [x, z, w, h] of [[-2.4, -2.6, 1.0, 0.7], [2.4, -2.6, 1.0, 0.7], [0, -3.2, 2.2, 0.9], [-4.0, 0.6, 0.6, 1.2], [4.0, 0.6, 0.6, 1.2]] as const) gear.push(block(root, w, h, 0.6, std('#141416', 0.5), S.x + x, 1.0, S.z + z));
  const drumRiser = block(root, 2.6, 0.4, 2.0, std('#1a1a1e', 0.5), S.x, 1.0, S.z - 1.6); gear.push(drumRiser);
  for (const x of [-1.2, 1.2]) { const ms = group(root, S.x + x, 1.0, S.z + 2.2); cyl(ms, 0.012, 0.012, 1.5, 6, std('#999', 0.3, 1), 0, 0.75, 0); gear.push(ms); }
  // crowd: baked poses, instanced, dark silhouettes; idle/clap flipbook
  const kinds: HumanKind[] = ['man-a', 'woman', 'man-b', 'man-longsleeves'];
  const pit: { x: number; y: number; z: number; ry: number }[] = [];
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 900 && pit.length < 260; k++) { const a = (rnd() - 0.5) * 2.4, R = 6.6 + rnd() * 1.6; pit.push({ x: S.x + Math.sin(a) * R, y: 0, z: S.z + Math.cos(a) * R, ry: a + Math.PI + (rnd() - 0.5) * 0.5 }); }
  const spots = [...pit, ...standing.sort(() => rnd() - 0.5)].slice(0, mobile ? 100 : 720);
  const crowdM = new THREE.MeshStandardMaterial({ color: '#2a3048', roughness: 0.85, vertexColors: true });
  const flip: { idle: THREE.InstancedMesh; clap: THREE.InstancedMesh; mats: THREE.Matrix4[] }[] = [];
  for (let ki = 0; ki < kinds.length; ki++) {
    const [gi, gc] = await Promise.all([bakePose(kinds[ki], 'Idle', 0.3), bakePose(kinds[ki], 'Clapping', 0.25)]);
    for (const g of [gi, gc]) { const c = g.getAttribute('color'); for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * 0.35, c.getY(k) * 0.35, c.getZ(k) * 0.4); }
    const mine = spots.filter((_, k) => k % kinds.length === ki);
    const mats = mine.map(s => new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.ry, 0)), new THREE.Vector3(1, 0.92 + rnd() * 0.16, 1)));
    const idle = new THREE.InstancedMesh(gi, crowdM, mats.length), clap = new THREE.InstancedMesh(gc, crowdM, mats.length);
    idle.count = clap.count = 0; idle.frustumCulled = clap.frustumCulled = false; root.add(idle, clap); flip.push({ idle, clap, mats });
  }
  // beams (additive cones) + warm god rays from behind the stage
  const beams: { m: THREE.Mesh; mat: THREE.ShaderMaterial; a: number }[] = [];
  const nB = mobile ? 4 : 6;
  for (let k = 0; k < nB; k++) { const g = new THREE.ConeGeometry(2.4, 16, 32, 1, true); g.translate(0, -8, 0);
    const mat = beamMat(k % 2 ? '#2fb7b0' : '#3d5bff', 1.6); const m = new THREE.Mesh(g, mat); const a = (k / nB) * Math.PI * 2;
    m.position.set(S.x + Math.cos(a) * 7, 9, S.z + Math.sin(a) * 7); root.add(m); beams.push({ m, mat, a }); }
  const rays: THREE.ShaderMaterial[] = [];
  for (let k = 0; k < 3; k++) { const g = new THREE.ConeGeometry(4.5, 26, 32, 1, true); g.translate(0, -13, 0); const mat = beamMat('#ffb35c', 2.2); rays.push(mat);
    const m = new THREE.Mesh(g, mat); m.position.set(S.x + (k - 1) * 5, 14, ARCH_Z0 + 1.5); m.rotation.x = -0.75; m.rotation.z = (k - 1) * -0.25; root.add(m); }
  const haze: THREE.MeshBasicMaterial[] = [];
  const hazeTex = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(90,130,255,1)'); gr.addColorStop(0.4, 'rgba(50,80,220,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  for (const [x, y, z, s] of [[0, 6, -121, 26], [-9, 5, -114, 16], [9, 5, -114, 16]] as const) { const m = new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); haze.push(m); const pl = plane(root, s, s * 0.7, m, S.x + x, y, z); pl.lookAt(S.x, y, S.z + 20); }
  const stageWash = new THREE.Mesh(new THREE.CircleGeometry(5.8, 64), new THREE.MeshBasicMaterial({ color: '#3d5bff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  stageWash.rotation.x = -Math.PI / 2; stageWash.position.set(S.x, 1.012, S.z); root.add(stageWash);
  void workGlow;

  let lastFlip = -1; const dir = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  return {
    update(p: number, t: number) {
      const u = clamp01((p - 0.56) / (0.87 - 0.56));
      const workOn = 1 - ramp(u, 0.4, 0.5); for (const w of work) w.visible = workOn > 0.02;
      truss.scale.setScalar(Math.max(0.001, popScale(ramp(u, 0.1, 0.22)))); truss.position.y = 9 + (1 - ramp(u, 0.1, 0.28)) * 3;
      arrays.forEach((a, i) => a.scale.setScalar(Math.max(0.001, popScale(ramp(u, 0.16 + i * 0.04, 0.28 + i * 0.04)))));
      gear.forEach((g, i) => g.scale.setScalar(Math.max(0.001, popScale(ramp(u, 0.2 + i * 0.025, 0.3 + i * 0.025)))));
      for (let i = 0; i < N_ARCH; i++) { const k = ramp(u, 0.4 + i * 0.035, 0.48 + i * 0.035) * (1 - 0.2 * ramp(u, 0.85, 0.92)); archMats[i].emissiveIntensity = k * 1.5; ringMats[i].opacity = k; }
      const fill = ramp(u, 0.52, 0.85);
      const flipNow = Math.floor(t * 2.2);
      for (const f of flip) { const n = Math.floor(f.mats.length * fill);
        if (f.idle.count !== n || flipNow !== lastFlip) { f.idle.count = f.clap.count = n; const z = new THREE.Matrix4().makeScale(0, 0, 0);
          for (let i = 0; i < n; i++) { const clapping = u > 0.82 && ((i * 7 + flipNow) % 3 === 0); f.idle.setMatrixAt(i, clapping ? z : f.mats[i]); f.clap.setMatrixAt(i, clapping ? f.mats[i] : z); }
          f.idle.instanceMatrix.needsUpdate = f.clap.instanceMatrix.needsUpdate = true; } }
      lastFlip = flipNow;
      const show = ramp(u, 0.84, 0.93);
      for (const b of beams) { b.mat.uniforms.uAlpha.value = show * 0.9; const sw = Math.sin(t * 0.7 + b.a * 2) * 0.5; const a = b.a + sw; dir.set(Math.cos(a) * 0.85, -0.55, Math.sin(a) * 0.85).normalize(); b.m.quaternion.setFromUnitVectors(down, dir); }
      for (const r of rays) r.uniforms.uAlpha.value = show * 0.35 + ramp(u, 0.3, 0.5) * 0.06;
      (stageWash.material as THREE.MeshBasicMaterial).opacity = show * 0.5;
      haze.forEach((h, i) => { h.opacity = show * (i ? 0.2 : 0.3); });
      for (const f of fixtures) (f.material as THREE.MeshStandardMaterial).emissive?.set(show > 0.1 ? '#3d5bff' : '#000000');
      const open = ramp(p, 0.89, 0.93); halves[0].position.x = S.x - archW(0) / 2 - open * 3; halves[1].position.x = S.x + archW(0) / 2 + open * 3;
    },
  };
}
