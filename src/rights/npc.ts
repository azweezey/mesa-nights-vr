// Rights Officer NPC.
// Primary: Mesh2Motion CC0 rigged human mannequin (rights-officer-mesh2motion.glb, 66-joint rig,
// clips 'idle' + 'talking' + 'greeting') driven by THREE.AnimationMixer: idle loops, crossfades to
// talking while the officer speaks, blends back to idle afterwards.
// Fallback: the previous CC0 MPFB/MakeHuman avatar (rights-officer-mpfb.glb) if Mesh2Motion fails.
// Lazy-loads GLTFLoader + MeshoptDecoder + .glb ONLY when entering Stop 6 ('rights')
// and disposes all geometries, materials, textures, skeleton boneTextures, and mixer caches on leaving Stop 6.
import * as THREE from 'three';
import { Panel, rr, txt, GOLD, CREAM } from '../audio/panel';

const MESH2MOTION_URL = import.meta.env.BASE_URL + 'avatars/rights-officer-mesh2motion.glb';
const MPFB_FALLBACK_URL = import.meta.env.BASE_URL + 'avatars/rights-officer-mpfb.glb';
const FADE_SEC = 0.35;

interface VisemeFrame {
  viseme: string;
  weight: number;
  jaw: number;
  funnel: number;
  pucker: number;
}

function charToViseme(clean: string, i: number): { frame: VisemeFrame; step: number } {
  const pair = clean.slice(i, i + 2);
  if (pair === 'th') return { frame: { viseme: 'viseme_TH', weight: 0.72, jaw: 0.28, funnel: 0.0, pucker: 0.0 }, step: 2 };
  if (pair === 'ch' || pair === 'sh') return { frame: { viseme: 'viseme_CH', weight: 0.72, jaw: 0.24, funnel: 0.35, pucker: 0.15 }, step: 2 };
  if (pair === 'ph') return { frame: { viseme: 'viseme_FF', weight: 0.7, jaw: 0.16, funnel: 0.0, pucker: 0.0 }, step: 2 };
  if (pair === 'oo') return { frame: { viseme: 'viseme_U', weight: 0.8, jaw: 0.34, funnel: 0.3, pucker: 0.5 }, step: 2 };
  if (pair === 'ee') return { frame: { viseme: 'viseme_I', weight: 0.78, jaw: 0.22, funnel: 0.0, pucker: 0.0 }, step: 2 };

  const ch = clean[i];
  if (ch === ' ' || ch === ',' || ch === '.' || ch === ';' || ch === ':' || ch === '—' || ch === '-') {
    return { frame: { viseme: '', weight: 0, jaw: 0.03, funnel: 0, pucker: 0 }, step: 1 };
  }
  switch (ch) {
    case 'a': return { frame: { viseme: 'viseme_aa', weight: 0.85, jaw: 0.58, funnel: 0.05, pucker: 0.0 }, step: 1 };
    case 'e': return { frame: { viseme: 'viseme_E', weight: 0.75, jaw: 0.36, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 'i': case 'y': return { frame: { viseme: 'viseme_I', weight: 0.72, jaw: 0.24, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 'o': return { frame: { viseme: 'viseme_O', weight: 0.82, jaw: 0.48, funnel: 0.42, pucker: 0.22 }, step: 1 };
    case 'u': case 'w': return { frame: { viseme: 'viseme_U', weight: 0.78, jaw: 0.3, funnel: 0.25, pucker: 0.48 }, step: 1 };
    case 'p': case 'b': case 'm': return { frame: { viseme: 'viseme_PP', weight: 0.8, jaw: 0.04, funnel: 0.0, pucker: 0.05 }, step: 1 };
    case 'f': case 'v': return { frame: { viseme: 'viseme_FF', weight: 0.72, jaw: 0.16, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 't': case 'd': return { frame: { viseme: 'viseme_DD', weight: 0.65, jaw: 0.25, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 'k': case 'g': case 'c': case 'q': return { frame: { viseme: 'viseme_kk', weight: 0.65, jaw: 0.32, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 's': case 'z': case 'x': return { frame: { viseme: 'viseme_SS', weight: 0.68, jaw: 0.18, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 'n': case 'l': return { frame: { viseme: 'viseme_nn', weight: 0.62, jaw: 0.24, funnel: 0.0, pucker: 0.0 }, step: 1 };
    case 'r': return { frame: { viseme: 'viseme_RR', weight: 0.65, jaw: 0.26, funnel: 0.2, pucker: 0.12 }, step: 1 };
    default: return { frame: { viseme: 'viseme_E', weight: 0.4, jaw: 0.24, funnel: 0.0, pucker: 0.0 }, step: 1 };
  }
}

interface SpeechTimeline {
  text: string;
  frames: VisemeFrame[];
  stepSec: number;
  duration: number;
  startedAt: number;
}

function buildTimeline(text: string, startedAt: number): SpeechTimeline {
  const frames: VisemeFrame[] = [];
  const clean = text.toLowerCase();
  for (let i = 0; i < clean.length; ) {
    const { frame, step } = charToViseme(clean, i);
    frames.push(frame);
    i += step;
  }
  const stepSec = 0.062;
  const duration = Math.max(2.0, Math.min(12, frames.length * stepSec));
  return { text, frames, stepSec, duration, startedAt };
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

const tmpV = new THREE.Vector3();

const ALL_VISEMES = [
  'viseme_PP', 'viseme_FF', 'viseme_TH', 'viseme_DD', 'viseme_kk', 'viseme_CH',
  'viseme_SS', 'viseme_nn', 'viseme_RR', 'viseme_aa', 'viseme_E', 'viseme_I', 'viseme_O', 'viseme_U',
];

function disposeAvatarTree(root: THREE.Object3D) {
  root.parent?.remove(root);
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  const texs = new Set<THREE.Texture>();
  root.traverse(o => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh && sm.skeleton?.boneTexture) {
      texs.add(sm.skeleton.boneTexture);
    }
    const m = o as THREE.Mesh;
    if (m.geometry) geos.add(m.geometry);
    if (m.material) {
      const list = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of list) {
        mats.add(mat);
        for (const val of Object.values(mat)) {
          if (val && (val as THREE.Texture).isTexture) texs.add(val as THREE.Texture);
        }
      }
    }
  });
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();
}

export class RightsOfficerNPC {
  readonly group = new THREE.Group();
  readonly body = new THREE.Group();
  readonly bubble: Panel;

  private baseYaw: number;
  private targetYaw: number;
  private timeline: SpeechTimeline | null = null;
  private bubbleText = '';
  private bubblePrompt = '';
  private speaking = false;
  private lastAnswer = '';

  // Lazy-loaded rigged human avatar state
  private avatarRoot: THREE.Object3D | null = null;
  private morphMeshes: THREE.Mesh[] = [];
  private bones = new Map<string, { bone: THREE.Bone; rest: THREE.Quaternion }>();
  private loadToken = 0;
  private loading = false;
  private loaded = false;
  private loadError = '';

  // Mesh2Motion skeletal animation
  private avatarSource: '' | 'mesh2motion' | 'mpfb-fallback' = '';
  private mixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private talkAction: THREE.AnimationAction | null = null;
  private clipNames: string[] = [];
  private currentClip: '' | 'idle' | 'talking' = '';
  private mesh2motionError = '';
  private skinnedMeshCount = 0;
  private morphTargetCount = 0;

  // Live animation values
  private morphWeights = new Map<string, number>();
  private jawOpen = 0;
  private activeViseme = '';
  private blinkVal = 0;
  private nextBlinkAt = 2.6;
  private blinkStartAt = -1;
  private headNod = 0;

  constructor(pos: [number, number, number], baseYaw: number) {
    this.baseYaw = baseYaw;
    this.targetYaw = baseYaw;
    this.group.position.set(pos[0], pos[1], pos[2]);
    this.body.rotation.y = baseYaw;
    this.group.add(this.body);

    // Local warm key + soft cool fill lights for the human avatar (live inside Stop 6 group only)
    const keyLight = new THREE.PointLight('#ffe6c8', 2.3, 4.8, 1.5);
    keyLight.position.set(0.42, 1.96, 1.05);
    this.body.add(keyLight);

    const fillLight = new THREE.PointLight('#cfe0ff', 1.05, 4.5, 1.5);
    fillLight.position.set(-0.75, 1.58, 0.85);
    this.body.add(fillLight);

    // Floating 3D Speech Bubble above the Rights Officer's head
    this.bubble = new Panel(960, 340, 1.48, 0, p => this.drawBubble(p));
    this.bubble.mesh.position.set(0, 2.22, 0.08);
    this.bubble.mesh.rotation.y = baseYaw;
    this.bubble.mesh.visible = false;
    this.group.add(this.bubble.mesh);
  }

  async load(): Promise<void> {
    if (this.loaded || this.loading) return;
    const token = ++this.loadToken;
    this.loading = true;
    this.loadError = '';
    this.mesh2motionError = '';
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      ]);
      if (token !== this.loadToken) return;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);

      let gltf: Awaited<ReturnType<typeof loader.loadAsync>> | null = null;
      try {
        const g = await loader.loadAsync(MESH2MOTION_URL);
        if (token !== this.loadToken) { disposeAvatarTree(g.scene); return; }
        const hasIdle = g.animations.some(a => a.name === 'idle');
        if (!hasIdle) { disposeAvatarTree(g.scene); throw new Error('Mesh2Motion .glb has no idle clip'); }
        gltf = g;
        this.avatarSource = 'mesh2motion';
      } catch (err) {
        this.mesh2motionError = String((err as Error)?.message ?? err);
        console.warn('Mesh2Motion Rights Officer failed, falling back to MPFB avatar:', this.mesh2motionError);
      }
      if (!gltf) {
        const g = await loader.loadAsync(MPFB_FALLBACK_URL);
        if (token !== this.loadToken) { disposeAvatarTree(g.scene); return; }
        gltf = g;
        this.avatarSource = 'mpfb-fallback';
      }

      const root = gltf.scene;
      // Measure & normalize to natural human height (~1.68 m) with feet at y = 0
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.1) {
        const sc = 1.68 / size.y;
        root.scale.setScalar(sc);
        root.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(root);
        root.position.y -= box2.min.y;
      }

      this.morphMeshes = [];
      this.bones.clear();
      this.skinnedMeshCount = 0;
      const uniqueTargets = new Set<string>();

      root.traverse(o => {
        if ((o as THREE.Bone).isBone) {
          const b = o as THREE.Bone;
          if (!this.bones.has(b.name)) {
            this.bones.set(b.name, { bone: b, rest: b.quaternion.clone() });
          }
        }
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.frustumCulled = false;
          if ((m as THREE.SkinnedMesh).isSkinnedMesh) this.skinnedMeshCount++;
          if (m.morphTargetDictionary && m.morphTargetInfluences) {
            this.morphMeshes.push(m);
            for (const k of Object.keys(m.morphTargetDictionary)) uniqueTargets.add(k);
          }
          // Make materials respond nicely to our local Stop 6 lights without needing an envMap
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            const std = mat as THREE.MeshStandardMaterial;
            if (std.isMeshStandardMaterial) {
              std.roughness = Math.max(0.45, std.roughness ?? 0.65);
              std.metalness = Math.min(0.15, std.metalness ?? 0.0);
              std.needsUpdate = true;
            }
          }
        }
      });

      this.morphTargetCount = uniqueTargets.size;
      this.avatarRoot = root;
      this.body.add(root);

      if (this.avatarSource === 'mesh2motion') {
        this.clipNames = gltf.animations.map(a => a.name);
        this.mixer = new THREE.AnimationMixer(root);
        const idle = THREE.AnimationClip.findByName(gltf.animations, 'idle')!;
        this.idleAction = this.mixer.clipAction(idle);
        this.idleAction.setLoop(THREE.LoopRepeat, Infinity);
        this.idleAction.play();
        const talk = THREE.AnimationClip.findByName(gltf.animations, 'talking');
        if (talk) {
          this.talkAction = this.mixer.clipAction(talk);
          this.talkAction.setLoop(THREE.LoopRepeat, Infinity);
        }
        this.currentClip = 'idle';
        this.mixer.update(0);
      } else {
        this.applyRelaxedDeskPose(0);
      }
      this.loaded = true;
    } catch (err) {
      this.loadError = String((err as Error)?.message ?? err);
      console.error('Failed to load Rights Officer avatar:', err);
    } finally {
      if (token === this.loadToken) this.loading = false;
    }
  }

  private clearMixer() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      if (this.avatarRoot) this.mixer.uncacheRoot(this.avatarRoot);
    }
    this.mixer = null;
    this.idleAction = null;
    this.talkAction = null;
    this.clipNames = [];
    this.currentClip = '';
  }

  // Crossfade idle <-> talking (talking only while the officer is speaking)
  private updateClips() {
    if (!this.mixer || !this.idleAction) return;
    const want: 'idle' | 'talking' = this.speaking && this.talkAction ? 'talking' : 'idle';
    if (want === this.currentClip) return;
    const next = want === 'talking' ? this.talkAction! : this.idleAction;
    const prev = want === 'talking' ? this.idleAction : this.talkAction;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (prev) next.crossFadeFrom(prev, FADE_SEC, false);
    this.currentClip = want;
  }

  unload() {
    this.loadToken++;
    this.stop();
    this.loading = false;
    this.loaded = false;
    this.clearMixer();
    this.avatarSource = '';
    if (this.avatarRoot) {
      disposeAvatarTree(this.avatarRoot);
      this.avatarRoot = null;
    }
    this.morphMeshes = [];
    this.bones.clear();
    this.morphWeights.clear();
    this.skinnedMeshCount = 0;
    this.morphTargetCount = 0;
    this.bubble.mesh.visible = false;
  }

  private setBoneOffset(name: string, rx: number, ry: number, rz: number) {
    const entry = this.bones.get(name);
    if (!entry) return;
    const qOff = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
    entry.bone.quaternion.copy(entry.rest).multiply(qOff);
  }

  private applyRelaxedDeskPose(now: number) {
    const breath = Math.sin(now * 1.85);
    // Subtle chest breathing
    this.setBoneOffset('Spine', breath * 0.008, 0, 0);
    this.setBoneOffset('Spine1', breath * 0.015, 0, 0);
    this.setBoneOffset('Spine2', breath * 0.012, 0, 0);

    // Relaxed standing-at-desk arms (lowers Mixamo/MPFB T-pose arms smoothly down & forward)
    this.setBoneOffset('LeftShoulder', 0.04, 0, -0.06);
    this.setBoneOffset('RightShoulder', 0.04, 0, 0.06);
    this.setBoneOffset('LeftArm', 0.22, 0.08, 1.12);
    this.setBoneOffset('RightArm', 0.22, -0.08, -1.12);
    this.setBoneOffset('LeftForeArm', 0.42, 0.12, 0.12);
    this.setBoneOffset('RightForeArm', 0.42, -0.12, -0.12);

    // Natural idle head sway + gentle nod while speaking
    const swayY = Math.sin(now * 0.7) * 0.045;
    const swayZ = Math.sin(now * 0.95) * 0.022;
    const nodX = this.speaking ? Math.sin(now * 4.2) * 0.045 + this.headNod : Math.sin(now * 1.1) * 0.015;
    this.setBoneOffset('Neck', nodX * 0.4, swayY * 0.4, swayZ * 0.4);
    this.setBoneOffset('Head', nodX * 0.6, swayY * 0.6, swayZ * 0.6);
  }

  private applyMorph(name: string, target: number, dt: number, speed = 20) {
    const cur = this.morphWeights.get(name) ?? 0;
    const next = cur + (target - cur) * Math.min(1, dt * speed);
    this.morphWeights.set(name, next);
    for (const m of this.morphMeshes) {
      const idx = m.morphTargetDictionary?.[name];
      if (idx !== undefined && m.morphTargetInfluences) {
        m.morphTargetInfluences[idx] = next;
      }
    }
    return next;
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
    this.headNod = 0.04;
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
        utt.pitch = 1.02;
        utt.onend = () => { this.speaking = false; this.bubble.dirty = true; };
        utt.onerror = () => { /* timeline still drives lip-sync */ };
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
    this.activeViseme = '';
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
    this.headNod *= Math.max(0, 1 - dt * 3);

    // Viseme & ARKit lip-sync timeline
    let targetJaw = 0;
    let targetFunnel = 0;
    let targetPucker = 0;
    let targetViseme = '';
    let targetVisemeWeight = 0;

    if (this.timeline) {
      const elapsed = now - this.timeline.startedAt;
      if (elapsed >= 0 && elapsed < this.timeline.duration) {
        const idx = Math.floor(elapsed / this.timeline.stepSec) % Math.max(1, this.timeline.frames.length);
        const f = this.timeline.frames[idx];
        targetViseme = f.viseme;
        targetVisemeWeight = f.weight;
        targetJaw = f.jaw;
        targetFunnel = f.funnel;
        targetPucker = f.pucker;
        this.speaking = true;
      } else {
        this.timeline = null;
        if (this.speaking) {
          this.speaking = false;
          this.bubble.dirty = true;
        }
      }
    }

    // Natural eye blink every 3-5 seconds
    if (this.blinkStartAt < 0 && now >= this.nextBlinkAt) {
      this.blinkStartAt = now;
    }
    let targetBlink = 0;
    if (this.blinkStartAt >= 0) {
      const be = now - this.blinkStartAt;
      if (be < 0.08) targetBlink = be / 0.08;
      else if (be < 0.18) targetBlink = 1 - (be - 0.08) / 0.1;
      else {
        this.blinkStartAt = -1;
        this.nextBlinkAt = now + 3.0 + ((now * 1.37) % 2.0);
      }
    }

    this.activeViseme = targetViseme;
    if (this.mixer) {
      this.updateClips();
      this.mixer.update(Math.min(Math.max(dt, 0), 0.05));
    } else if (this.loaded) {
      this.applyRelaxedDeskPose(now);
      this.jawOpen = this.applyMorph('jawOpen', targetJaw, dt, 22);
      this.applyMorph('mouthFunnel', targetFunnel, dt, 20);
      this.applyMorph('mouthPucker', targetPucker, dt, 20);
      const smile = this.speaking ? 0.18 : 0.12;
      this.applyMorph('mouthSmileLeft', smile, dt, 8);
      this.applyMorph('mouthSmileRight', smile, dt, 8);
      this.applyMorph('browInnerUp', this.speaking ? 0.12 + Math.sin(now * 3.1) * 0.06 : 0.02, dt, 10);

      for (const v of ALL_VISEMES) {
        this.applyMorph(v, v === targetViseme ? targetVisemeWeight : 0, dt, 24);
      }

      this.blinkVal = this.applyMorph('eyeBlinkLeft', targetBlink, dt, 35);
      this.applyMorph('eyeBlinkRight', targetBlink, dt, 35);
    } else {
      this.jawOpen += (targetJaw - this.jawOpen) * Math.min(1, dt * 22);
    }

    if (this.bubble.mesh.visible) {
      this.bubble.redraw(now, 0.08);
    }
  }

  // World height of the left hand bone: changes as the skeletal clips play (proof that frames advance)
  private handHeight(): number {
    const b = this.bones.get('hand_l')?.bone;
    if (!b) return 0;
    b.getWorldPosition(tmpV);
    return +tmpV.y.toFixed(4);
  }

  get state() {
    let maxMorph = 0;
    for (const [k, v] of this.morphWeights.entries()) {
      if ((k === 'jawOpen' || k.startsWith('viseme_') || k === 'mouthFunnel' || k === 'mouthPucker') && v > maxMorph) {
        maxMorph = v;
      }
    }
    return {
      speaking: this.speaking,
      bubbleVisible: this.bubble.mesh.visible,
      answer: this.lastAnswer,
      prompt: this.bubblePrompt,
      jawOpen: +this.jawOpen.toFixed(3),
      maxSpeechMorph: +maxMorph.toFixed(3),
      activeViseme: this.activeViseme,
      blinkValue: +this.blinkVal.toFixed(3),
      avatarLoaded: this.loaded,
      avatarLoading: this.loading,
      avatarError: this.loadError,
      skinnedMeshCount: this.skinnedMeshCount,
      morphTargetCount: this.morphTargetCount,
      boneCount: this.bones.size,
      avatarSource: this.avatarSource,
      mesh2motionError: this.mesh2motionError,
      mixerActive: !!this.mixer,
      clips: this.clipNames.slice(),
      currentClip: this.currentClip,
      mixerTime: this.mixer ? +this.mixer.time.toFixed(3) : 0,
      idleTime: this.idleAction ? +this.idleAction.time.toFixed(3) : 0,
      talkingTime: this.talkAction ? +this.talkAction.time.toFixed(3) : 0,
      idleWeight: this.idleAction ? +this.idleAction.getEffectiveWeight().toFixed(3) : 0,
      talkingWeight: this.talkAction ? +this.talkAction.getEffectiveWeight().toFixed(3) : 0,
      idleRunning: !!this.idleAction && this.idleAction.isRunning(),
      talkingRunning: !!this.talkAction && this.talkAction.isRunning(),
      handHeight: this.handHeight(),
      yaw: +this.body.rotation.y.toFixed(3),
      targetYaw: +this.targetYaw.toFixed(3),
      baseYaw: +this.baseYaw.toFixed(3),
    };
  }
}
