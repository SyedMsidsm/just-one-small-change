// Talks to our own server. Every call resolves to a checked object or null; it never throws.
import { CFG, TWISTS, clip } from './config.js';

async function post(path, body) {
  try {
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(CFG.ai.timeoutMs) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

const str = (v) => typeof v === 'string' && v.trim().length > 0;

export function goodStory(d) {
  return !!d && str(d.truth) && str(d.client) && str(d.boss) && str(d.mil) && Array.isArray(d.decoys) && d.decoys.length === 2 && d.decoys.every(str)
    && Array.isArray(d.hints) && d.hints.length === 3 && d.hints.every((h, i) => str(h) && Math.abs(h.trim().split(/\s+/).length - CFG.words[i]) <= 1);
}

export async function aiStory(job) {
  const d = await post('/api/story', { job });
  return goodStory(d) ? { ...d, job } : null;
}

export async function aiFloor(floor, job, behaviour) {
  const d = await post('/api/floor', { floor, job, behaviour });
  if (!d || !str(d.opening) || !Array.isArray(d.changes) || d.changes.filter(str).length < 4 || !TWISTS.includes(d.twist) || !str(d.twist_line)) return null;
  return { opening: clip(d.opening, 90), changes: d.changes.filter(str).map((c) => clip(c, 48)), twist: d.twist, twistLine: clip(d.twist_line, 48) };
}

export async function aiFriend(text) {
  const d = await post('/api/friend', { text });
  return goodStory({ ...d, truth: text }) ? { ...d, truth: text } : null;
}
