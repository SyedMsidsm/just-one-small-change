// Recorded sounds from public/audio. A missing file is simply silent. Nothing loads before a user gesture.
const SFX = ['step', 'hum', 'calm', 'word', 'no', 'hit', 'urgent', 'voice', 'scratch', 'lift', 'sip', 'buried', 'wrong', 'six', 'click'];
const MUSIC = ['title', 'floors', 'overtime', 'kitchen'];
const VOICES = ['v_client', 'v_boss', 'v_mil', 'v_grandma'];
const buffers = {};
let ctx, musicGain, sfxGain, current = null, wanted = null, humNode = null;
export const settings = { music: 0.6, sounds: 0.8, voices: true, muted: false };

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  musicGain = ctx.createGain(); musicGain.connect(ctx.destination);
  sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
  apply();
  for (const n of [...SFX, ...MUSIC, ...VOICES]) load(n);
}

async function load(name) {
  try {
    const r = await fetch(`/audio/${name}.mp3`);
    if (!r.ok) return;
    buffers[name] = await ctx.decodeAudioData(await r.arrayBuffer());
    if (name === wanted) music(name);
  } catch { /* silent */ }
}

export function apply() {
  if (!ctx) return;
  musicGain.gain.value = settings.muted ? 0 : settings.music * 0.55;
  sfxGain.gain.value = settings.muted ? 0 : settings.sounds;
}

function start(name, dest, loop = false, rate = 1) {
  if (!ctx || !buffers[name]) return null;
  const s = ctx.createBufferSource();
  s.buffer = buffers[name]; s.loop = loop; s.playbackRate.value = rate; s.connect(dest); s.start();
  return s;
}

export const sfx = (name, rate = 1) => start(name, sfxGain, false, rate);
export const voice = (who) => { if (settings.voices) start(`v_${who}`, sfxGain); };

export function music(name) {
  wanted = name;
  if (!ctx) return;
  if (current?.name === name) return;
  current?.node.stop(); current = null;
  const node = name && start(name, musicGain, true);
  if (node) current = { name, node };
}

export function hum(on) {
  if (on && !humNode) humNode = sfx('hum');
  if (!on && humNode) { humNode.stop(); humNode = null; }
}

export const pauseAll = (p) => { if (ctx) p ? ctx.suspend() : ctx.resume(); };
