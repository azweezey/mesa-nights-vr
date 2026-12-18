// Low-poly Rights Officer NPC with smooth turn-to-face, viseme jaw lip-sync,
// speech synthesis (+ silent/timed fallback for headless/Quest), and floating 3D speech bubble.
// Adapted from our company-hq-vr NPC pattern (MIT, English viseme jaw weights inspired by TalkingHead).
import * as THREE from 'three';
import { Panel, rr, txt, GOLD, CREAM } from '../audio/panel';

const VISEME_JAW: Record<string, number> = {
  a: 0.85, e: 0.55, i: 0.35, o: 0.78, u: 0.45, y: 0.38,
  b: 0.06, m: 0.04, p: 0.05, f: 0.22, v: 0.22,
  t: 0.3, d: 0.3, s: 0.25, z: 0.25, l: 0.4, r: 0.35, n: 0.28,
  k: 0.42, g: 0.42, c: 0.32, h: 0.48, w: 0.36,
};

export interface SpeechTimeline {
  text: string;
  weights: number[];
  stepSec: number;
  duration: number;
  startedAt: number;
}

function buildTimeline(text: string, startedAt: number): SpeechTimeline {
  const weights: number[] = [];
  const clean = text.toLowerCase();
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ' || ch === ',' || ch === '.' || ch === ';' || ch === ':' || ch === '—') {
      weights.push(0.05);
    } else {
      weights.push(VISEME_JAW[ch] ?? 0.3);
    }
  }
  const stepSec = 0.055;
  const duration = Math.max(1.8, Math.min(11, weights.length * stepSec));
  return { text, weights, stepSec, duration, startedAt };
}

function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export class RightsOfficerNPC {
  readonly group = new THREE.Group();
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  readonly jaw: THREE.Mesh;
  readonly bubble: Panel;

  private baseYaw: number;
  private targetYaw: number;
  private timeline: SpeechTimeline | null = null;
  private bubbleText = '';
  private bubblePrompt = '';
  private jawOpen = 0;
  private speaking = false;
  private lastAnswer = '';

  constructor(pos: [number, number, number], baseYaw: number) {
    this.baseYaw = baseYaw;
    this.targetYaw = baseYaw;
    this.group.position.set(pos[0], pos[1], pos[2]);
    this.body.rotation.y = baseYaw;
    this.group.add(this.body);

    const suitMat = new THREE.MeshLambertMaterial({ color: '#1b2640' });
    const shirtMat = new THREE.MeshLambertMaterial({ color: '#e8e2d5' });
    const tieMat = new THREE.MeshLambertMaterial({ color: '#d4a24c' });
    const skinMat = new THREE.MeshLambertMaterial({ color: '#d9b18e' });
    const hairMat = new THREE.MeshLambertMaterial({ color: '#241b16' });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0d1018' });
    const mouthMat = new THREE.MeshBasicMaterial({ color: '#2a1215' });

    // Torso (seated/standing behind desk, low-poly)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.24), suitMat);
    torso.position.set(0, 1.06, 0);
    this.body.add(torso);

    // Shirt collar + gold tie
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.255), shirtMat);
    shirt.position.set(0, 1.15, 0.005);
    this.body.add(shirt);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.265), tieMat);
    tie.position.set(0, 1.13, 0.008);
    this.body.add(tie);

    // Shoulders / arms resting near desk
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.14), suitMat);
      arm.position.set(side * 0.29, 1.02, 0.06);
      arm.rotation.x = -0.35;
      this.body.add(arm);
    }

    // Neck + Head group
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8), skinMat);
    neck.position.set(0, 1.38, 0);
    this.body.add(neck);

    this.head.position.set(0, 1.54, 0);
    this.body.add(this.head);

    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), skinMat);
    cranium.position.set(0, 0.02, 0);
    this.head.add(cranium);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.09, 0.255), hairMat);
    hair.position.set(0, 0.135, -0.01);
    this.head.add(hair);

    // Glasses frames (subtle gold executive look)
    const frameMat = new THREE.MeshBasicMaterial({ color: '#f5c56b' });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.015), eyeMat);
      eye.position.set(side * 0.055, 0.035, 0.128);
      this.head.add(eye);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.01), frameMat);
      lens.position.set(side * 0.055, 0.035, 0.124);
      this.head.add(lens);
    }

    // Animated Jaw (pivots / drops for viseme lip-sync)
    this.jaw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.16), skinMat);
    this.jaw.position.set(0, -0.095, 0.045);
    this.head.add(this.jaw);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, 0.015), mouthMat);
    mouth.position.set(0, -0.055, 0.122);
    this.head.add(mouth);

    // Floating 3D Speech Bubble above NPC head
    this.bubble = new Panel(960, 340, 1.48, 0, p => this.drawBubble(p));
    this.bubble.mesh.position.set(0, 2.16, 0.08);
    this.bubble.mesh.rotation.y = baseYaw;
    this.bubble.mesh.visible = false;
    this.group.add(this.bubble.mesh);
  }

  private drawBubble(p: Panel) {
    const g = p.g;
    rr(g, 8, 8, p.W - 16, p.H - 16, 26);
    g.fillStyle = 'rgba(7,12,28,0.95)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = GOLD;
    g.stroke();

    txt(g, 'RIGHTS OFFICER · ' + (this.bubblePrompt || 'ANSWER'), 32, 42, '600 22px Cinzel', GOLD);
    txt(g, this.speaking ? '● SPEAKING' : 'READ-ONLY', p.W - 32, 42, '600 20px Outfit', this.speaking ? '#5bff8a' : 'rgba(245,240,232,0.55)', 'right');

    g.font = '400 27px Outfit';
    const lines = wrapLines(g, this.bubbleText, p.W - 64).slice(0, 6);
    lines.forEach((line, i) => {
      txt(g, line, 32, 98 + i * 38, '400 27px Outfit', CREAM);
    });
  }

  speak(promptLabel: string, text: string, now: number, lookAtPos?: THREE.Vector3) {
    this.bubblePrompt = promptLabel.toUpperCase();
    this.bubbleText = text;
    this.lastAnswer = text;
    this.timeline = buildTimeline(text, now);
    this.speaking = true;
    this.bubble.mesh.visible = true;
    this.bubble.dirty = true;

    if (lookAtPos) {
      const dx = lookAtPos.x - this.group.position.x;
      const dz = lookAtPos.z - this.group.position.z;
      this.targetYaw = Math.atan2(dx, dz);
    }

    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.rate = 1.03;
        utt.pitch = 0.94;
        utt.onend = () => { this.speaking = false; this.bubble.dirty = true; };
        utt.onerror = () => { /* timeline still drives jaw */ };
        window.speechSynthesis.speak(utt);
      }
    } catch {
      // Headless / restricted browsers fall back to viseme timeline cleanly.
    }
  }

  stop() {
    this.speaking = false;
    this.timeline = null;
    this.jawOpen = 0;
    this.jaw.position.y = -0.095;
    this.jaw.rotation.x = 0;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }

  tick(now: number, dt: number) {
    // Smoothly turn toward targetYaw
    let diff = this.targetYaw - this.body.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.body.rotation.y += diff * Math.min(1, dt * 6);
    this.bubble.mesh.rotation.y = this.body.rotation.y;

    // Gentle idle breathing + head nod
    this.head.position.y = 1.54 + Math.sin(now * 2.1) * 0.008;
    this.head.rotation.z = Math.sin(now * 1.1) * 0.025;

    // Viseme jaw animation
    let targetJaw = 0;
    if (this.timeline) {
      const elapsed = now - this.timeline.startedAt;
      if (elapsed >= 0 && elapsed < this.timeline.duration) {
        const idx = Math.floor(elapsed / this.timeline.stepSec) % Math.max(1, this.timeline.weights.length);
        targetJaw = this.timeline.weights[idx] ?? 0.25;
        this.speaking = true;
      } else {
        this.timeline = null;
        if (this.speaking) {
          this.speaking = false;
          this.bubble.dirty = true;
        }
      }
    }
    this.jawOpen += (targetJaw - this.jawOpen) * Math.min(1, dt * 22);
    this.jaw.position.y = -0.095 - this.jawOpen * 0.036;
    this.jaw.rotation.x = this.jawOpen * 0.34;

    if (this.bubble.mesh.visible) {
      this.bubble.redraw(now, 0.08);
    }
  }

  get state() {
    return {
      speaking: this.speaking,
      bubbleVisible: this.bubble.mesh.visible,
      answer: this.lastAnswer,
      prompt: this.bubblePrompt,
      jawOpen: +this.jawOpen.toFixed(3),
      yaw: +this.body.rotation.y.toFixed(3),
      targetYaw: +this.targetYaw.toFixed(3),
      baseYaw: +this.baseYaw.toFixed(3),
    };
  }
}
