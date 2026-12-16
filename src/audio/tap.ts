// Stereo, frame-stamped capture of any audio node (drum kit, Music Lab). Sample-accurate to the audio clock, so a take
// lines up with the song. Pure Web Audio (AudioWorklet), no libraries.
const SRC = 'const Z=new Float32Array(128);class T extends AudioWorkletProcessor{constructor(){super();this.on=false;this.L=new Float32Array(4096);this.R=new Float32Array(4096);this.n=0;this.f=0;this.port.onmessage=e=>{this.on=e.data;if(!this.on)this.flush()}}' +
  'flush(){if(this.n){this.port.postMessage({frame:this.f,l:this.L.slice(0,this.n),r:this.R.slice(0,this.n)});this.n=0}}' +
  'process(i){if(!this.on)return true;const c=i[0]||[];const l=c[0]||Z,r=c[1]||l;if(!this.n)this.f=currentFrame;this.L.set(l,this.n);this.R.set(r,this.n);this.n+=l.length;if(this.n>4096-128)this.flush();return true}}registerProcessor("mn-tap",T)';
const registered = new WeakMap<BaseAudioContext, Promise<void>>();
function register(ctx: AudioContext) {
  let p = registered.get(ctx);
  if (!p) { const url = URL.createObjectURL(new Blob([SRC], { type: 'application/javascript' })); p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)); registered.set(ctx, p); p.catch(() => registered.delete(ctx)); }
  return p;
}
export class Tap {
  private chunks: { frame: number; l: Float32Array; r: Float32Array }[] = []; private startFrame = 0;
  private constructor(private ctx: AudioContext, private source: AudioNode, private node: AudioWorkletNode, private sink: GainNode) {
    node.port.onmessage = e => this.chunks.push(e.data as { frame: number; l: Float32Array; r: Float32Array });
  }
  static async create(ctx: AudioContext, source: AudioNode): Promise<Tap> {
    await register(ctx);
    const node = new AudioWorkletNode(ctx, 'mn-tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
    const sink = ctx.createGain(); sink.gain.value = 0; source.connect(node); node.connect(sink); sink.connect(ctx.destination);
    return new Tap(ctx, source, node, sink);
  }
  /** Start capturing at context time 'when'. */
  start(when: number) { this.chunks = []; this.startFrame = Math.round(when * this.ctx.sampleRate); this.node.port.postMessage(true); }
  stop() { this.node.port.postMessage(false); }
  /** Stitch the chunks into [L, R] starting exactly at the start time. */
  async collect(): Promise<[Float32Array, Float32Array]> {
    await new Promise(r => setTimeout(r, 150));
    let end = 0; for (const c of this.chunks) end = Math.max(end, c.frame + c.l.length - this.startFrame);
    const L = new Float32Array(Math.max(0, end)), R = new Float32Array(Math.max(0, end));
    for (const c of this.chunks) { const o = c.frame - this.startFrame, from = Math.max(0, -o); if (from < c.l.length) { L.set(c.l.subarray(from), o + from); R.set(c.r.subarray(from), o + from); } }
    this.chunks = []; return [L, R];
  }
  dispose() { this.stop(); try { this.source.disconnect(this.node); } catch { /* */ } this.node.disconnect(); this.sink.disconnect(); this.node.port.onmessage = null; }
}
