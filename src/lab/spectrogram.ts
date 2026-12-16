// SPECTROGRAM: scrolling frequency picture of the master output or the mic. One small 128x64 DataTexture.
import * as THREE from 'three';
import { Panel, bg, button, txt } from '../audio/panel';
import type { LabCtx, LabTool } from './common';

const W = 128, H = 64;
const RAMP: [number, number, number][] = [[5, 8, 20], [60, 20, 90], [190, 50, 90], [245, 160, 70], [245, 240, 232]];
function color(v: number): [number, number, number] { v = Math.max(0, Math.min(0.999, v)) * (RAMP.length - 1); const i = Math.floor(v), f = v - i, a = RAMP[i], b = RAMP[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }

export function create(c: LabCtx): LabTool {
  const an = c.ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.5; an.minDecibels = -95; an.maxDecibels = -25;
  let src: 'master' | 'mic' = 'master', mic: MediaStream | null = null, micNode: MediaStreamAudioSourceNode | null = null, msg = '';
  c.eng.master.connect(an);
  const data = new Uint8Array(W * H * 4); for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const spec = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false }));
  spec.position.y = -0.24; c.group.add(spec);
  const panel = new Panel(1024, 200, 0.62, 0, draw); panel.mesh.position.y = 0.0; c.group.add(panel.mesh); c.addPanel(panel);
  panel.ctls.push({ id: 'src-master', kind: 'button', x: 24, y: 96, w: 300, h: 70, onPress: () => { void setSrc('master'); } });
  panel.ctls.push({ id: 'src-mic', kind: 'button', x: 340, y: 96, w: 300, h: 70, onPress: () => { void setSrc('mic'); } });
  function draw(p: Panel) {
    bg(p, 'SPECTROGRAM', src === 'mic' ? 'mic' : 'master out');
    button(p, p.ctls[0], 'MASTER OUT', { on: src === 'master' }); button(p, p.ctls[1], 'MIC', { on: src === 'mic' });
    txt(p.g, msg || 'low notes at the bottom, highs at the top', 1000, 131, '400 22px Outfit', msg ? '#ff4a3d' : 'rgba(245,240,232,0.6)', 'right');
  }
  function dropMic() { micNode?.disconnect(); micNode = null; mic?.getTracks().forEach(t => t.stop()); mic = null; }
  async function setSrc(s: 'master' | 'mic') {
    msg = '';
    if (s === 'master') { dropMic(); try { c.eng.master.connect(an); } catch { /* */ } src = s; panel.dirty = true; return; }
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { msg = (e as { name?: string }).name === 'NotAllowedError' ? 'Mic blocked: allow it in site settings' : 'No mic available'; panel.dirty = true; return; }
    try { c.eng.master.disconnect(an); } catch { /* */ }
    micNode = c.ctx.createMediaStreamSource(mic); micNode.connect(an); src = 'mic'; panel.dirty = true;
  }
  const bins = new Uint8Array(an.frequencyBinCount), map: number[] = [];
  const ny = c.ctx.sampleRate / 2; for (let y = 0; y < H; y++) map.push(Math.min(bins.length - 1, Math.round(40 * Math.pow(12000 / 40, y / (H - 1)) / ny * bins.length)));
  let last = 0; const stats = { columns: 0, lastColumnEnergy: 0 };
  return { panels: [panel],
    tick(now) {
      panel.redraw(now, 0.1);
      if (now - last < 1 / 30) return; last = now; an.getByteFrequencyData(bins);
      data.copyWithin(0, 4); let e = 0; // shift every row left one pixel (rows are contiguous; the wrapped pixel is overwritten below)
      for (let y = 0; y < H; y++) { const v = bins[map[y]] / 255; e += v; const [r, g, b] = color(v); const o = (y * W + W - 1) * 4; data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255; }
      stats.columns++; stats.lastColumnEnergy = e / H; tex.needsUpdate = true;
    },
    dispose() { dropMic(); try { c.eng.master.disconnect(an); } catch { /* */ } an.disconnect(); c.removePanel(panel); panel.dispose(); spec.parent?.remove(spec); spec.geometry.dispose(); (spec.material as THREE.Material).dispose(); tex.dispose(); },
    api: { stats, setSrc } };
}
