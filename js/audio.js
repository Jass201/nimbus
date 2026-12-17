// Shared Web Audio graph. Every sound source in Nimbus feeds one analyser that the visualizer reads.
let ctx, analyser, monitorGain;
const live = new Set(); // names of sources currently making sound

export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.82;
    monitorGain = ctx.createGain(); // sources that should be heard go through here
    monitorGain.connect(ctx.destination);
    monitorGain.connect(analyser);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return { ctx, analyser, out: monitorGain };
}

export const getAnalyser = () => analyser;
export const setLive = (name, on) => { on ? live.add(name) : live.delete(name); };
export const isLive = () => live.size > 0;
