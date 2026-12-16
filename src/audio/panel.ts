// A flat in-world control panel: one canvas-texture plane (1 draw call) + one instanced overlay for meters, knobs and
// playheads (1 draw call). Controls are rectangles in canvas pixels; rays hit the plane and map through its UVs.
import * as THREE from 'three';

export const NIGHT = '#050814', CREAM = '#f5f0e8', GOLD = '#f5c56b';
export type CtlKind = 'button' | 'vfader' | 'hbar';
export interface Ctl { id: string; kind: CtlKind; x: number; y: number; w: number; h: number; enabled?: () => boolean; onPress?: () => void; onDrag?: (v: number) => void }

export class Panel {
  readonly mesh: THREE.Mesh; readonly W: number; readonly H: number; readonly g: CanvasRenderingContext2D;
  readonly overlay: THREE.InstancedMesh; ctls: Ctl[] = []; hover: string | null = null;
  private tex: THREE.CanvasTexture; private wM: number; private hM: number; private m4 = new THREE.Matrix4(); private col = new THREE.Color();
  dirty = true; private lastDraw = -1;
  constructor(W: number, H: number, widthM: number, overlayCount: number, public draw: (p: Panel) => void) {
    this.W = W; this.H = H; this.wM = widthM; this.hM = widthM * H / W;
    const c = document.createElement('canvas'); c.width = W; c.height = H; this.g = c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.wM, this.hM), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, fog: false, toneMapped: false }));
    this.mesh.renderOrder = 5;
    this.overlay = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), overlayCount);
    this.overlay.position.z = 0.002; this.overlay.renderOrder = 6; this.overlay.frustumCulled = false;
    for (let i = 0; i < overlayCount; i++) { this.m4.makeScale(0, 0, 1); this.overlay.setMatrixAt(i, this.m4); this.overlay.setColorAt(i, this.col.set('#000')); }
    this.mesh.add(this.overlay); if (!overlayCount) this.overlay.visible = false;
  }
  /** Redraw the canvas at most every minGap seconds, and only when something changed. */
  redraw(now: number, minGap = 0.08) {
    if (!this.dirty || now - this.lastDraw < minGap) return;
    this.dirty = false; this.lastDraw = now; this.g.clearRect(0, 0, this.W, this.H); this.draw(this); this.tex.needsUpdate = true;
  }
  /** Overlay quad i covering canvas rect (x, y, w, h). */
  bar(i: number, x: number, y: number, w: number, h: number, color: string) {
    const lx = ((x + w / 2) / this.W - 0.5) * this.wM, ly = (0.5 - (y + h / 2) / this.H) * this.hM;
    this.m4.makeScale(Math.max(1e-4, w / this.W * this.wM), Math.max(1e-4, h / this.H * this.hM), 1).setPosition(lx, ly, 0);
    this.overlay.setMatrixAt(i, this.m4); this.overlay.setColorAt(i, this.col.set(color));
  }
  commitBars() { this.overlay.instanceMatrix.needsUpdate = true; if (this.overlay.instanceColor) this.overlay.instanceColor.needsUpdate = true; }

  /** Visible only if it and every parent are visible (the raycaster itself ignores visibility). */
  shown() { for (let o: THREE.Object3D | null = this.mesh; o; o = o.parent) if (!o.visible) return false; return true; }
  private uvHit(rc: THREE.Raycaster) { if (!this.shown()) return null; const h = rc.intersectObject(this.mesh, false)[0]; return h && h.uv ? { px: h.uv.x * this.W, py: (1 - h.uv.y) * this.H, distance: h.distance } : null; }
  ctlAt(px: number, py: number) { return this.ctls.find(c => px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h && (!c.enabled || c.enabled())) || null; }
  /** Ray hit on the panel plane (for hover / press). */
  pick(rc: THREE.Raycaster) { const h = this.uvHit(rc); return h ? { ...h, ctl: this.ctlAt(h.px, h.py) } : null; }
  /** Where a ray crosses the panel's (infinite) plane, in canvas pixels; keeps a fader drag going past its edge. */
  planePx(rc: THREE.Raycaster) {
    this.mesh.updateMatrixWorld(); const n = new THREE.Vector3(0, 0, 1).transformDirection(this.mesh.matrixWorld), o = new THREE.Vector3().setFromMatrixPosition(this.mesh.matrixWorld);
    const p = rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, o), new THREE.Vector3()); if (!p) return null;
    this.mesh.worldToLocal(p); return { px: (p.x / this.wM + 0.5) * this.W, py: (0.5 - p.y / this.hM) * this.H };
  }
  /** World position of canvas pixel (px, py). */
  worldAt(px: number, py: number) { this.mesh.updateMatrixWorld(); return this.mesh.localToWorld(new THREE.Vector3((px / this.W - 0.5) * this.wM, (0.5 - py / this.H) * this.hM, 0)); }
  /** Free the GPU resources (geometry, materials, canvas texture, instanced overlay) and detach. */
  dispose() {
    this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.tex.dispose();
    this.overlay.geometry.dispose(); (this.overlay.material as THREE.Material).dispose(); this.overlay.dispose();
  }
  setHover(id: string | null) { if (id !== this.hover) { this.hover = id; this.dirty = true; } }
}

// ---------- drawing helpers ----------
export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
export function bg(p: Panel, title: string, sub: string) {
  const g = p.g; rr(g, 6, 6, p.W - 12, p.H - 12, 28); g.fillStyle = 'rgba(5,8,20,0.92)'; g.fill(); g.lineWidth = 5; g.strokeStyle = GOLD; g.stroke();
  txt(g, title, 34, 46, '400 30px Cinzel', GOLD); txt(g, sub, p.W - 34, 46, 'italic 400 30px "Playfair Display"', CREAM, 'right');
}
export function button(p: Panel, c: Ctl, label: string, opts: { on?: boolean; color?: string; font?: string } = {}) {
  const g = p.g, en = !c.enabled || c.enabled(), hov = p.hover === c.id && en, col = opts.color || GOLD, fill = opts.on || hov;
  g.globalAlpha = en ? 1 : 0.3; rr(g, c.x, c.y, c.w, c.h, Math.min(24, c.h / 2)); g.fillStyle = fill ? col : NIGHT; g.fill(); g.lineWidth = 4; g.strokeStyle = col; g.stroke();
  txt(g, label, c.x + c.w / 2, c.y + c.h / 2 + 2, opts.font || '400 26px Cinzel', fill ? NIGHT : col, 'center'); g.globalAlpha = 1;
}
export const clock = (t: number) => { t = Math.max(0, t); const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); };
export const levelColor = (l: number) => (l > 0.95 ? '#ff4a3d' : l > 0.7 ? GOLD : '#5bff8a');

/** Dispose every geometry, material and texture under obj (meshes, instanced meshes, lines, points) and detach it. */
export function disposeTree(obj: THREE.Object3D) {
  obj.parent?.remove(obj);
  obj.traverse(o => {
    const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) { for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose(); mat.dispose(); }
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
}
