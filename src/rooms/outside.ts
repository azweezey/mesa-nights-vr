// Night sky, desert ground, far mesas, and the building shell.
import * as THREE from 'three';
import { std, box, block } from '../kit';

export function buildOutside(scene: THREE.Scene, mobile: boolean) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = clamp(vP.y, -0.1, 1.0); vec3 top = vec3(0.006,0.009,0.03); vec3 hor = vec3(0.06,0.035,0.06); vec3 glowc = vec3(0.35,0.16,0.08); vec3 c = mix(hor, top, smoothstep(0.0, 0.5, h)); c += glowc * exp(-max(h,0.0) * 16.0) * 0.5; gl_FragColor = vec4(c, 1.0); }',
  }));
  scene.add(sky);
  const starPos: number[] = []; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (mobile ? 700 : 1500); i++) { const a = rnd() * Math.PI * 2, y = 0.1 + rnd() * 0.9, r = Math.sqrt(1 - y * y); starPos.push(Math.cos(a) * r * 400, y * 400, Math.sin(a) * r * 400); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#f5f0e8', size: 1.3, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std('#0f0c0b', 0.95)); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; scene.add(ground);
  const mesaMat = new THREE.MeshBasicMaterial({ color: '#07081a', fog: false });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + rnd() * 0.3, d = 230 + rnd() * 90, w = 18 + rnd() * 40, h = 10 + rnd() * 22;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.8, w, h, 7, 1), mesaMat); m.position.set(Math.cos(a) * d, h / 2 - 1, Math.sin(a) * d - 60); m.rotation.y = rnd() * 3; scene.add(m); }
  // building shell (z 16 .. -86), dark, so nothing leaks between rooms
  const shell = std('#151317', 0.9);
  for (const s of [-1, 1]) block(scene, 0.4, 11, 102, shell, s * 15.2, 0, -35);
  box(scene, 30.8, 0.4, 102, shell, 0, 11, -35);
}
