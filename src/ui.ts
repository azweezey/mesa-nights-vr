// In-world UI: one title card per stop and the big next / previous buttons. Canvas textures in the brand fonts,
// unlit, drawn on top of the scene so they always read.
import * as THREE from 'three';
import { STOPS, type Stop } from './stops';

const NIGHT = '#050814', CREAM = '#f5f0e8', GOLD = '#f5c56b';

function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }
function tex(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t; }
function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function wrap(g: CanvasRenderingContext2D, s: string, maxW: number): string[] {
  const out: string[] = []; let line = '';
  for (const word of s.split(' ')) { const t = line ? line + ' ' + word : word; if (g.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line); return out;
}
function uiMat(map: THREE.Texture) { return new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }); }

/** Title card for a stop: eyebrow (Cinzel, gold), headline (Playfair italic, cream), one or two body lines (Outfit). */
export function makeCard(stop: Stop, i: number): THREE.Mesh {
  const W = 1024, H = 512, [c, g] = canvas(W, H);
  roundRect(g, 8, 8, W - 16, H - 16, 36); g.fillStyle = 'rgba(5,8,20,0.86)'; g.fill(); g.lineWidth = 6; g.strokeStyle = GOLD; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = GOLD; g.font = '400 30px Cinzel'; g.letterSpacing = '4px';
  g.fillText((String(i + 1).padStart(2, '0') + ' / ' + String(STOPS.length).padStart(2, '0') + ' · ' + stop.room).toUpperCase(), W / 2, 62);
  g.letterSpacing = '0px'; g.fillStyle = CREAM;
  let size = 64; g.font = 'italic 400 ' + size + 'px "Playfair Display"'; let lines = wrap(g, stop.title, W - 120);
  if (lines.length > 2) { size = 50; g.font = 'italic 400 ' + size + 'px "Playfair Display"'; lines = wrap(g, stop.title, W - 120); }
  const top = 150; lines.forEach((l, k) => g.fillText(l, W / 2, top + k * size * 1.15));
  let y = top + lines.length * size * 1.15 + 18;
  g.fillStyle = GOLD; g.font = '400 30px Outfit'; g.fillText(stop.eyebrow, W / 2, y); y += 52;
  g.fillStyle = 'rgba(245,240,232,0.85)'; g.font = '400 28px Outfit';
  const body = [...stop.body]; if (stop.links) body.push('Stream it: ' + stop.links.map(l => l.label.replace('Listen on ', '')).join(' · '));
  for (const b of body) for (const l of wrap(g, b, W - 140)) { if (y > H - 40) break; g.fillText(l, W / 2, y); y += 40; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), uiMat(tex(c))); m.renderOrder = 10; m.name = 'card-' + stop.id; return m;
}

export interface Button { mesh: THREE.Mesh; action: () => void; setHover(h: boolean): void; setEnabled(e: boolean): void; enabled: boolean }

/** Gold-on-night-blue pill button; hover flips it to night-on-gold. */
export function makeButton(label: string, dir: -1 | 1, action: () => void): Button {
  const W = 512, H = 192;
  const draw = (hover: boolean, enabled: boolean) => {
    const [c, g] = canvas(W, H);
    roundRect(g, 6, 6, W - 12, H - 12, 90); g.fillStyle = hover ? GOLD : NIGHT; g.globalAlpha = enabled ? 1 : 0.35; g.fill();
    g.lineWidth = 8; g.strokeStyle = GOLD; g.stroke();
    const fg = hover ? NIGHT : GOLD; g.fillStyle = fg; g.font = '400 52px Cinzel'; g.letterSpacing = '3px'; g.textBaseline = 'middle';
    const ax = dir < 0 ? 70 : W - 70; g.beginPath(); g.moveTo(ax + dir * 26, H / 2); g.lineTo(ax - dir * 18, H / 2 - 30); g.lineTo(ax - dir * 18, H / 2 + 30); g.closePath(); g.fill();
    g.textAlign = 'center'; g.fillText(label, W / 2 + (dir < 0 ? 24 : -24), H / 2 + 3);
    return tex(c);
  };
  const tx = { idle: draw(false, true), hover: draw(true, true), off: draw(false, false) };
  const mat = uiMat(tx.idle);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.1575), mat); mesh.renderOrder = 11; mesh.name = 'btn-' + label;
  const b: Button = { mesh, action, enabled: true,
    setHover(h) { const t = !b.enabled ? tx.off : h ? tx.hover : tx.idle; if (mat.map !== t) { mat.map = t; mat.needsUpdate = true; } },
    setEnabled(e) { b.enabled = e; b.setHover(false); } };
  return b;
}
