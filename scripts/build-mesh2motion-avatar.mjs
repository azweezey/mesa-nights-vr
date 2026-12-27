// Combine Mesh2Motion CC0 human model + CC0 animation clips into one animated .glb.
import { NodeIO } from '/workspace/quest-lab/car-showroom/node_modules/@gltf-transform/core/dist/index.js';
import { ALL_EXTENSIONS } from '/workspace/quest-lab/car-showroom/node_modules/@gltf-transform/extensions/dist/index.js';
import { meshopt, prune, dedup } from '/workspace/quest-lab/car-showroom/node_modules/@gltf-transform/functions/dist/index.js';
import { MeshoptEncoder, MeshoptDecoder } from '/workspace/quest-lab/car-showroom/node_modules/meshoptimizer/index.js';
import fs from 'node:fs';

const SRC = '/workspace/quest-lab/mesh2motion-src/app/';
const OUT = process.argv[2] ?? '/workspace/quest-lab/mesh2motion-src/rights-officer-mesh2motion.raw.glb';
const CLIPS = [
  ['animations/idle-subtle.glb', 'idle'],
  ['animations/idle-talking.glb', 'talking'],
  ['animations/greeting.glb', 'greeting'],
];

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const doc = await io.read(SRC + 'model.glb');
const root = doc.getRoot();
const byName = new Map();
for (const n of root.listNodes()) byName.set(n.getName(), n);

for (const [file, name] of CLIPS) {
  const a = await io.read(SRC + file);
  const srcAnim = a.getRoot().listAnimations()[0];
  const anim = doc.createAnimation(name);
  const samplerMap = new Map();
  let dropped = 0, missing = 0;
  for (const ch of srcAnim.listChannels()) {
    const targetName = ch.getTargetNode().getName();
    const node = byName.get(targetName);
    if (!node) { missing++; continue; }
    if (ch.getTargetPath() === 'scale') { dropped++; continue; } // constant 1,1,1 in these clips
    const s = ch.getSampler();
    let ns = samplerMap.get(s);
    if (!ns) {
      const input = doc.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice()).setBuffer(root.listBuffers()[0]);
      const so = s.getOutput();
      const output = doc.createAccessor().setType(so.getType()).setArray(so.getArray().slice()).setNormalized(so.getNormalized()).setBuffer(root.listBuffers()[0]);
      ns = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation(s.getInterpolation());
      anim.addSampler(ns);
      samplerMap.set(s, ns);
    }
    const nc = doc.createAnimationChannel().setSampler(ns).setTargetNode(node).setTargetPath(ch.getTargetPath());
    anim.addChannel(nc);
  }
  console.log(name, 'channels', anim.listChannels().length, 'droppedScale', dropped, 'missingTargets', missing);
}

// sanity: scale channels really constant?
for (const [file] of CLIPS) {
  const a = await io.read(SRC + file);
  for (const ch of a.getRoot().listAnimations()[0].listChannels()) {
    if (ch.getTargetPath() !== 'scale') continue;
    const arr = ch.getSampler().getOutput().getArray();
    for (const v of arr) if (Math.abs(v - 1) > 1e-3) { console.log('NON-UNIT SCALE in', file, v); break; }
  }
}

root.listScenes()[0].setName('RightsOfficerMesh2Motion');
doc.getRoot().getAsset().extras = {
  source: 'Mesh2Motion (https://github.com/Mesh2Motion/mesh2motion-app) static/assets/human/model.glb + animations/idle-subtle.glb, idle-talking.glb, greeting.glb',
  license: 'CC0-1.0',
};
if (!process.env.NOCOMPRESS) await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 14, quantizeColor: 8, quantizeWeight: 8, quantizeGeneric: 16 }));
await io.write(OUT, doc);
console.log('wrote', OUT, fs.statSync(OUT).size);
