// Sharper pixel art for "Just One Small Change": twice the resolution, shaded parts, and a small pose rig.
import zlib from 'node:zlib'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'art2'); fs.mkdirSync(OUT, { recursive: true });
export const INK = '#2b1533';
const F = Object.fromEntries('A010101111101101 B110101110101110 C011100100100011 D110101101101110 E111100110100111 F111100110100100 G011100101101011 H101101111101101 I111010010010111 J001001001101010 K101101110101101 L100100100100111 M101111111101101 N110101101101101 O010101101101010 P110101110100100 Q010101101111011 R110101110101101 S011100010001110 T111010010010010 U101101101101111 V101101101101010 W101101111111101 X101101010101101 Y101101010010010 Z111001010100111 0111101101101111 1010110010010111 2111001111100111 3111001011001111 4101101111001001 5111100111001111 6111100111101111 7111001001001001 8111101111101111 9111101111001111 !010010010000010 ?111001010000010 :000010000010000 +000010111010000 .000000000000010 -000000111000000 %101001010100101 /001001010100100'.split(' ').map(s => [s[0], s.slice(1)]));

// ---------- colour ----------
const C = new Map(), RM = new Map();
export const rgb = c => { let v = C.get(c); if (v) return v; const s = c.length < 6 ? '#' + [...c.slice(1)].map(q => q + q).join('') : c; v = [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); v.push(s.length > 7 ? parseInt(s.slice(7, 9), 16) : 255); C.set(c, v); return v; };
const hx = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hx([0, 1, 2].map(i => p[i] + (q[i] - p[i]) * k)); };
export const ramp = c => { if (typeof c !== 'string') return c; let v = RM.get(c); if (!v) RM.set(c, v = { hi: mix(c, '#fff6df', .45), base: c, lo: mix(c, '#5a2a78', .3), deep: mix(c, INK, .66) }); return v; };

// ---------- shapes ----------
class Mask {
  constructor(w, h) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); this.x0 = w; this.y0 = h; this.x1 = -1; this.y1 = -1; this.v = 1; }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.m[y * this.w + x]; }
  scan(x0, y0, x1, y1, f) { for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(this.w - 1, Math.ceil(x1)); x++) if (f(x + .5, y + .5)) { this.m[y * this.w + x] = this.v; if (this.v) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; } } return this; }
  r(x, y, w, h, q = 0) { return this.scan(x, y, x + w, y + h, (a, b) => { if (a < x || b < y || a > x + w || b > y + h) return false; if (!q) return true; const dx = Math.max(x + q - a, a - (x + w - q), 0), dy = Math.max(y + q - b, b - (y + h - q), 0); return dx * dx + dy * dy <= q * q; }); }
  e(cx, cy, rx, ry = rx) { return this.scan(cx - rx, cy - ry, cx + rx, cy + ry, (a, b) => ((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 <= 1); }
  poly(p) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return this.scan(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (a, b) => { let n = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > b) !== (p[j][1] > b) && a < (p[j][0] - p[i][0]) * (b - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) n = !n; return n; }); }
  cap(x0, y0, x1, y1, r0, r1 = r0) { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1, m = Math.max(r0, r1); return this.scan(Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, (a, b) => { const t = Math.max(0, Math.min(1, ((a - x0) * dx + (b - y0) * dy) / l)); return Math.hypot(a - x0 - dx * t, b - y0 - dy * t) <= r0 + (r1 - r0) * t; }); }
  cut(f) { this.v = 0; f(this); this.v = 1; return this; }
}
export class Img {
  constructor(w, h, bg) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); if (bg) this.r(0, 0, w, h, bg); }
  p(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return this; const a = rgb(c), i = (y * this.w + x) * 4, d = this.d; if (a[3] === 255) { d[i] = a[0]; d[i + 1] = a[1]; d[i + 2] = a[2]; d[i + 3] = 255; return this; } const k = a[3] / 255, b = d[i + 3] / 255, o = k + b * (1 - k); for (let j = 0; j < 3; j++) d[i + j] = (a[j] * k + d[i + j] * b * (1 - k)) / o; d[i + 3] = o * 255; return this; }
  r(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c); return this; }
  a(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[(y * this.w + x) * 4 + 3]; }
  // one shaded part: light from the top left, shade at the bottom right, and a thin line where it lies over something
  part(fn, c, { hi = 1, lo = 2, line } = {}) {
    const k = new Mask(this.w, this.h); fn(k); if (k.x1 < 0) return this; const q = ramp(c), ln = line === undefined ? q.deep : line, ed = [];
    for (let y = k.y0 - 1; y <= k.y1 + 1; y++) for (let x = k.x0 - 1; x <= k.x1 + 1; x++) {
      if (!k.at(x, y)) { if (ln && this.a(x, y) > 200 && (k.at(x - 1, y) || k.at(x + 1, y) || k.at(x, y - 1) || k.at(x, y + 1))) ed.push(x, y); continue; }
      this.p(x, y, lo && !k.at(x + (lo >> 1), y + lo) ? q.lo : hi && !k.at(x - (hi >> 1), y - hi) ? q.hi : q.base);
    }
    for (let i = 0; i < ed.length; i += 2) this.p(ed[i], ed[i + 1], ln); return this;
  }
  flat(fn, c) { return this.part(fn, c, { hi: 0, lo: 0, line: null }); }
  // light or shade in flat rings, like painted light
  soft(cx, cy, rx, ry, c, a = 60, n = 4) { const [r, g, b] = rgb(c); for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(this.h - 1, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(this.w - 1, cx + rx); x++) { const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (q >= 1 || !this.a(x, y)) continue; const k = (1 - q) * n, z = Math.floor(k) + ((k % 1) > .5 + ((x + y) % 2 ? .25 : -.25) ? 1 : 0); this.p(x, y, hx([r, g, b, a * Math.min(z, n) / n])); } return this; }
  l(x0, y0, x1, y1, c, w = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) this.r(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, w, w, c); return this; }
  t(s, x, y, c, k = 1) { for (const ch of String(s)) { const g = F[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') this.r(x + (i % 3) * k, y + (i / 3 | 0) * k, k, k, c); x += 4 * k; } return this; }
  outline(c = INK) { const s = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.a(x, y) < 40 && (this.a(x - 1, y) > 200 || this.a(x + 1, y) > 200 || this.a(x, y - 1) > 200 || this.a(x, y + 1) > 200)) s.push([x, y]); s.forEach(([x, y]) => this.p(x, y, c)); return this; }
  b(s, x, y, f = 0) { x = Math.round(x); y = Math.round(y); for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const k = (j * s.w + (f ? s.w - 1 - i : i)) * 4, a = s.d[k + 3]; if (!a) continue; const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue; if (a === 255) this.d.set(s.d.subarray(k, k + 4), (Y * this.w + X) * 4); else this.p(X, Y, hx([s.d[k], s.d[k + 1], s.d[k + 2], a])); } return this; }
  // where the picture really is, so sheets can be cropped
  box() { let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.d[(y * this.w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; }
  crop(x, y, w, h) { const m = new Img(w, h); m.b(this, -x, -y); return m; }
  zoom(k) { const m = new Img(this.w * k, this.h * k); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const i = ((y / k | 0) * this.w + (x / k | 0)) * 4; m.d.set(this.d.subarray(i, i + 4), (y * m.w + x) * 4); } return m; }
  save(n) { const raw = Buffer.alloc((this.w * 4 + 1) * this.h), D = Buffer.from(this.d.buffer); for (let y = 0; y < this.h; y++) D.copy(raw, y * (this.w * 4 + 1) + 1, y * this.w * 4, (y + 1) * this.w * 4); const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(b)); return Buffer.concat([l, b, c]); }, h = Buffer.alloc(13); h.writeUInt32BE(this.w, 0); h.writeUInt32BE(this.h, 4); h[8] = 8; h[9] = 6; fs.writeFileSync(path.join(OUT, n + '.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', h), ch('IDAT', zlib.deflateSync(raw, { level: 9 })), ch('IEND', Buffer.alloc(0))])); return this; }
}

// ---------- rig: figure coordinates, feet at 0,0, up is negative ----------
class Pen {
  constructor(k, g) { this.k = k; this.g = g; }
  e(x, y, rx, ry = rx) { this.k.e(this.g.X(x, y), this.g.Y(y), rx * this.g.sx, ry * this.g.sy); return this; }
  c(x0, y0, x1, y1, r0, r1 = r0) { const g = this.g; this.k.cap(g.X(x0, y0), g.Y(y0), g.X(x1, y1), g.Y(y1), r0, r1); return this; }
  r(x, y, w, h, q = 0) { const g = this.g; this.k.r(g.X(x + w / 2, y + h / 2) - w * g.sx / 2, g.Y(y), w * g.sx, h * g.sy, q); return this; }
  poly(p) { this.k.poly(p.map(([x, y]) => [this.g.X(x, y), this.g.Y(y)])); return this; }
  cut(f) { this.k.v = 0; f(this); this.k.v = 1; return this; }
}
export class Rig {
  constructor(w, h, ox, oy, { sx = 1, sy = 1, lean = 0 } = {}) { Object.assign(this, { ox, oy, sx, sy, lean }); this.i = new Img(w, h); }
  X(x, y) { return this.ox + (x - this.lean * y / 60) * this.sx; } Y(y) { return this.oy + y * this.sy; }
  part(f, c, o) { this.i.part(k => f(new Pen(k, this)), c, o); return this; }
  flat(f, c) { return this.part(f, c, { hi: 0, lo: 0, line: null }); }
  px(x, y, w, h, c) { this.i.r(Math.round(this.X(x + w / 2, y + h / 2) - w * this.sx / 2), Math.round(this.Y(y)), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), c); return this; }
}
const ik = (ax, ay, bx, by, l, bend) => { const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy) || .01, 2 * l - .01), a = Math.atan2(dy, dx), k = Math.acos(d / (2 * l)); return [ax + Math.cos(a + bend * k) * l, ay + Math.sin(a + bend * k) * l]; };
const reach = (ax, ay, x, y, l) => { const d = Math.hypot(x - ax, y - ay); return d > 2 * l ? [ax + (x - ax) * 2 * l / d, ay + (y - ay) * 2 * l / d] : [x, y]; };

// ---------- faces ----------
const W = '#ffffff';
function eyes(g, kind, x, y, gap, o = {}) {
  for (const s of [-1, 1]) { const e = x + s * gap, far = o.turn && s > 0, w = far ? 4 : 6;
    if (kind === 'blink') g.px(e - 3, y + 1, w, 2, INK);
    else if (kind === 'happy') g.px(e - 3, y, 2, 2, INK).px(e - 2, y - 2, 4, 2, INK).px(e + 1, y, 2, 2, INK);
    else if (kind === 'x') for (const q of [-1, 0, 1]) g.px(e + q * 2 - 1, y + q * 2 - 1, 2, 2, INK).px(e + q * 2 - 1, y - q * 2 - 1, 2, 2, INK);
    else if (kind === 'heart') g.px(e - 4, y - 3, 3, 4, '#e5384f').px(e + 1, y - 3, 3, 4, '#e5384f').px(e - 4, y - 2, 8, 3, '#e5384f').px(e - 3, y + 1, 6, 1, '#e5384f').px(e - 2, y + 2, 4, 1, '#e5384f').px(e - 1, y + 3, 2, 1, '#e5384f').px(e - 3, y - 2, 1, 1, W);
    else if (kind === 'wide') g.px(e - 4, y - 4, 8, 9, INK).px(e - 3, y - 5, 6, 11, INK).px(e - 3, y - 3, 6, 7, W).px(e - 1 + (o.look || 0), y - 1, 2, 3, INK);
    else if (kind === 'tired') g.px(e - 3, y, w, 4, INK).px(e - 2, y + 1, 1, 1, W).px(e - 4, y - 2, w + 2, 2, o.lid || '#a5633d').px(e - 3, y + 6, w, 1, o.lid || '#a5633d');
    else { g.px(e - 2, y - 4, far ? 3 : 4, 8, INK).px(e - 3, y - 3, w, 6, INK).px(e - 2, y - 3, 2, 3, W); if (!far) g.px(e + 1, y + 1, 1, 1, '#c39bff'); }
    if (o.lash) g.px(e + (s > 0 ? 2 : -4), y - 5, 2, 2, INK);
    const b = o.brow || 0, bc = o.bc || INK, by = y - 9;
    if (bc !== 'none') { if (b === 'angry') g.px(e + s * 2 - 2, by, 4, 2, bc).px(e - s * 2 - 2, by + 2, 4, 2, bc); else if (b === 'worry') g.px(e + s * 2 - 2, by + 2, 4, 2, bc).px(e - s * 2 - 2, by, 4, 2, bc); else g.px(e - 3, by - b, far ? 5 : 6, 2, bc); } }
}
function mouth(g, kind, x, y, o = {}) {
  if (kind === 'flat') g.px(x - 3, y, 6, 2, INK);
  else if (kind === 'smile') g.px(x - 4, y, 8, 2, INK).px(x - 5, y - 1, 2, 2, INK).px(x + 3, y - 1, 2, 2, INK);
  else if (kind === 'sad') g.px(x - 3, y, 6, 2, INK).px(x - 5, y + 1, 2, 2, INK).px(x + 3, y + 1, 2, 2, INK);
  else if (kind === 'grin') g.px(x - 7, y - 2, 14, 5, INK).px(x - 6, y - 3, 12, 7, INK).px(x - 6, y - 2, 12, 3, W).px(x - 5, y + 1, 10, 2, '#e5566b');
  else if (kind === 'teeth') g.px(x - 6, y - 2, 12, 5, INK).px(x - 5, y - 1, 10, 3, W).px(x - 2, y - 1, 1, 3, INK).px(x + 2, y - 1, 1, 3, INK);
  else if (kind === 'open') g.px(x - 4, y - 2, 8, 6, INK).px(x - 3, y - 3, 6, 8, INK).px(x - 2, y + 2, 4, 2, '#ff6d7f');
  else if (kind === 'shout') g.px(x - 6, y - 4, 12, 9, INK).px(x - 5, y - 5, 10, 11, INK).px(x - 4, y - 4, 8, 2, W).px(x - 3, y + 2, 6, 3, '#ff6d7f');
  else if (kind === 'o') g.px(x - 2, y - 2, 4, 5, INK).px(x - 1, y, 2, 2, '#ff6d7f');
  else if (kind === 'lips') g.px(x - 4, y - 1, 8, 3, '#c41f3f').px(x - 3, y - 2, 6, 1, '#e5566b').px(x - 4, y, 8, 1, '#7a1230');
  else if (kind === 'lipsopen') g.px(x - 4, y - 2, 8, 6, '#c41f3f').px(x - 3, y - 1, 6, 4, INK).px(x - 2, y + 2, 4, 1, '#ff6d7f');
}

// ---------- people ----------
const PAPER = ['#ffffff', '#ffe7c4', '#ffffff', '#ffd9e6', '#ffffff', '#d9f4ff', '#ffffff', '#ffe7c4'];
export function person(o, q = {}) {
  const P = { view: 'front', bob: 0, lean: 0, sx: 1, sy: 1, jump: 0, fl: [-6.5, 0], fr: [6.5, 0], hl: [-17, -14.5], hr: [17, -14.5], eye: 'open', look: 0, mouth: o.mouth || 'flat', brow: 0, hx: 0, hy: 0, papers: 0, sway: 0, item: '', ph: 0, al: 9.5, ...q };
  const g = new Rig(140, 150, 70, 138 - P.jump, P), b = P.bob, sh = -36 + b, hip = -17 + b * .5, x = P.hx, y = -53 + b + P.hy, dk = c => mix(c, INK, .32), side = P.view === 'side', back = P.view === 'back';
  const pile = (cx, cy, w) => { for (let i = 0; i < P.papers; i++) { const X = cx + [0, 2, -2, 1, -1, 3, -3, 0][i % 8] + P.sway * (i / 8) ** 1.4 * 10, Y = cy - i * 4.8 + (P.pileY || 0); g.part(k => k.r(X - w / 2, Y - 5, w, 5, 1), PAPER[i % 8], { hi: 0, lo: 1, line: '#7d6f98' }).px(X - w / 2 + 3, Y - 4, w * .4, 1, '#9a8fb0').px(X + w / 2 - 8, Y - 4, 4, 2, i % 3 ? '#b9aecb' : '#e5384f'); } };
  const arm = (ax, ay, [tx, ty], bend, col, sk, fist) => { const [hX, hY] = reach(ax, ay, tx, ty + b, P.al), e = ik(ax, ay, hX, hY, P.al, bend); if (o.short) g.part(k => k.c(e[0], e[1], hX, hY, 3.4, 3), sk).part(k => k.c(ax, ay, (ax + e[0]) / 2, (ay + e[1]) / 2, 4.6, 4.8), col); else g.part(k => k.c(ax, ay, e[0], e[1], 4.4, 4).c(e[0], e[1], hX, hY - .5, 4, 3.5), col); g.part(k => k.e(hX, hY + 1, fist || 3.8), sk, { lo: 1 }); if (o.bangle) g.px(hX - 4, hY - 4, 8, 2, '#ffd23f').px(hX - 4, hY - 2, 8, 1, '#e5384f'); return [hX, hY]; };
  const shoe = (fx, fy, s, dim) => { g.part(k => k.r(fx - 5.5, fy - 6, side ? 13 : 11, 6, 3), dim ? dk(o.shoe) : o.shoe, { lo: 1 }); g.px(fx - 5, fy - 1, side ? 12 : 10, 1, o.sole || '#b9aecb'); };

  if (side) {
    const farArm = [2, sh + 5], nearArm = [-1, sh + 5];
    arm(...farArm, P.hl, 1, dk(o.top2 || o.top), dk(o.skin));
    for (const [far, f] of [[1, P.fl], [0, P.fr]]) { const h0 = far ? 1.5 : -1, kn = ik(h0, hip, f[0], f[1] - 5, 7.6, -1); g.part(k => k.c(h0, hip, kn[0], kn[1], 4.8, 4.3).c(kn[0], kn[1], f[0], f[1] - 5, 4.3, 3.8), far ? dk(o.leg) : o.leg); shoe(f[0], f[1], 1, far); }
    g.part(k => k.r(-9, sh, 18, hip - sh + 4, 7), o.top, { lo: 3 }); o.cloth?.(g, P, sh, hip, 'side');
    g.part(k => k.c(0, sh + 2, x * .6 + 1, y + 10, 4.6), dk(o.skin), { hi: 0, lo: 0 });
    g.part(k => k.e(x + 1, y, 16.6, 15.6).r(x - 11, y - 2, 27, 16, 8).e(x + 17.6, y + 5, 2.4, 2), o.skin, { hi: 0, lo: 3 });
    eyes(g, P.eye, x + 8, y + 2, 5.4, { turn: 1, brow: P.brow, bc: o.bc, lid: dk(o.skin), look: 1 }); mouth(g, P.mouth, x + 9, y + 10); g.px(x + 1, y + 7, 4, 2, '#ff8f7a99');
    o.hair(g, x, y, 'side'); g.part(k => k.e(x - 4, y + 4, 3.4, 4), o.skin, { lo: 1 }); o.extra?.(g, P, x, y, sh, 'side'); pile(x - 1, y - 15, 27);
    const h = arm(...nearArm, P.hr, 1, o.top2 || o.top, o.skin); held(g, P, h, 'side'); return g.i.outline();
  }
  o.behind?.(g, P, x, y, sh);
  if (o.skirt) { g.part(k => k.r(P.fl[0] - 5, P.fl[1] - 5, 10, 5, 2).r(P.fr[0] - 5, P.fr[1] - 5, 10, 5, 2), o.shoe, { lo: 1 }); const w = (P.swish || 0); g.part(k => k.poly([[-11, hip - 8], [11, hip - 8], [15.5 + w, -4], [14 + w, -2], [-14 + w, -2], [-15.5 + w, -4]]), o.skirt, { lo: 3 }); for (const f of [-7, 0, 7]) g.i.l(g.X(f * .7, hip), g.Y(hip), g.X(f + w, -8), g.Y(-9), ramp(o.skirt).lo); g.part(k => k.poly([[-14.6 + w, -9], [14.6 + w, -9], [15.4 + w, -4], [14 + w, -2], [-14 + w, -2], [-15.4 + w, -4]]), o.hem, { lo: 1 }); for (let i = -12; i <= 12; i += 4) g.px(i + w, -7, 2, 2, o.hem2 || '#c9861a'); }
  else for (const [s, f] of [[-1, P.fl], [1, P.fr]]) { g.part(k => k.c(s * 5.8, hip, f[0], f[1] - 6, 5, 4.4), o.leg); shoe(f[0] + s * .6, f[1], s); }
  g.part(k => k.r(-12.5, sh, 25, hip - sh + 4, 7), o.top, { lo: 3 }); o.cloth?.(g, P, sh, hip, P.view);
  const arms = () => { const L = arm(-12.5, sh + 5, P.hl, 1, o.top2 || o.top, o.skin, P.palm === 'l' ? 7 : 0), Rr = arm(12.5, sh + 5, P.hr, -1, o.top2 || o.top, o.skin, P.palm === 'r' ? 7 : 0); if (P.palm) { const h = P.palm === 'l' ? L : Rr; for (const f of [-5, -2, 1, 4]) g.part(k => k.r(h[0] + f - .5, h[1] - 9 + Math.abs(f) * .4, 3, 6, 1.4), o.skin, { lo: 0 }); } held(g, P, Rr, 'r'); held(g, P, L, 'l'); };
  if (back) arms();
  g.part(k => k.c(0, sh + 2, x * .6, y + 10, 5), dk(o.skin), { hi: 0, lo: 0 });
  g.part(k => k.e(x - 17, y + 3, 3.6, 4.2).e(x + 17, y + 3, 3.6, 4.2), o.skin, { lo: 1 });
  g.part(k => k.e(x, y, 17, 15.6).r(x - 14.5, y - 2, 29, 16, 8.5), o.skin, { hi: 0, lo: 3 });
  if (!back) { g.px(x - 14, y + 7, 5, 2, '#ff7f7f88').px(x + 9, y + 7, 5, 2, '#ff7f7f88').px(x - 1 + P.look, y + 6, 3, 1, dk(o.skin)); eyes(g, P.eye, x + P.look, y + 1, 7.4, { brow: P.brow, bc: o.bc, lash: o.lash, lid: mix(o.skin, INK, .25), look: Math.sign(P.look) }); mouth(g, P.mouth, x + P.look * .6, y + 10); }
  o.hair(g, x, y, P.view); o.extra?.(g, P, x, y, sh, P.view);
  pile(x, y - 15, 33); if (!back) arms();
  if (P.sweat) g.part(k => k.e(x + 21, y - 8 + P.sweat, 2, 3), '#8fe3ff', { lo: 1 });
  return g.i.outline();
}
// things people hold
function held(g, P, [x, y], s) {
  const it = P.item; if (!it) return;
  if (it === 'laptop' && s === 'r') { g.part(k => k.r(-13, y - 1, 26, 4, 1.5), '#9aa3bd', { lo: 1 }).part(k => k.r(-12, y - 16, 24, 15, 2), '#cfd6e6', { lo: 2 }).part(k => k.e(0, y - 9, 3), '#3ddcc8', { lo: 1 }); g.px(-8, y - 13, 5, 2, '#ffd23f').px(5, y - 6, 4, 2, '#ff5d73'); }
  if (it === 'tuck' && (s === 'r' || s === 'side')) g.part(k => k.r(x - 11, y - 6, 20, 13, 2), '#cfd6e6').part(k => k.e(x - 1, y, 2.4), '#3ddcc8', { lo: 0 });
  if (it === 'tuckl' && s === 'l') g.part(k => k.r(x - 6, y - 8, 19, 13, 2), '#cfd6e6').part(k => k.e(x + 4, y - 2, 2.4), '#3ddcc8', { lo: 0 });
  if (it === 'flag' && s === 'r') { const a = Math.sin(P.ph * 6.283) * 2.5; g.part(k => k.c(x, y + 4, x + 3, y - 22, 1.1), '#b98b5e', { hi: 0, lo: 0 }).part(k => k.poly([[x + 4, y - 23], [x + 13, y - 21 + a], [x + 24, y - 23 - a], [x + 23, y - 10 - a], [x + 12, y - 9 + a], [x + 3, y - 11]]), '#ffffff', { lo: 2 }).px(x + 8, y - 18, 10, 1, '#9a8fb0').px(x + 8, y - 15, 7, 1, '#b9aecb'); }
  if (it === 'chai' && (s === 'r' || s === 'side')) glass(g, x, y + 2, P.ph);
  if (it === 'cup' && s === 'r') { g.part(k => k.r(x - 4.5, y - 10, 9, 13, 2), W, { lo: 2 }).part(k => k.r(x - 5.5, y - 12, 11, 3, 1), '#7a4a2a', { lo: 1 }).part(k => k.r(x - 4.5, y - 6, 9, 5), '#4a5bd0', { lo: 1 }); }
  if (it === 'phone' && s === 'r') g.part(k => k.r(x - 3.5, y - 12, 7, 14, 1.6), '#3a2a4a').px(x - 2, y - 10, 4, 9, '#8fe3ff');
  if (it === 'phonel' && s === 'l') g.part(k => k.r(x - 4, y - 13, 8, 14, 1.6), '#3a2a4a').px(x - 3, y - 11, 6, 9, '#5fd38a').px(x - 1, y - 8, 2, 4, W);
  if (it === 'spoon' && s === 'r') g.part(k => k.c(x, y + 3, x + 3, y - 14, 1.3).e(x + 3.6, y - 17, 3.4, 4.4), '#b5743c');
}
export function glass(g, x, y, ph = 0) { g.part(k => k.poly([[x - 5, y - 11], [x + 5, y - 11], [x + 4, y + 2], [x - 4, y + 2]]), '#e9f6ff', { lo: 1 }).part(k => k.poly([[x - 4, y - 8], [x + 4, y - 8], [x + 3.2, y + 1], [x - 3.2, y + 1]]), '#d98a45', { lo: 1, line: null }); g.px(x - 4, y - 8, 8, 1, '#f3c58f').px(x + 2, y - 9, 1, 8, '#ffffffcc'); steam(g, x, y - 13, ph); }
export function steam(g, x, y, ph) { for (let i = 0; i < 3; i++) { const t = ((ph + i / 3) % 1), X = x + (i - 1) * 3 + Math.sin(t * 6.3 + i * 2) * 1.6, Y = y - t * 11, a = Math.round(230 * (1 - t)); if (a > 30) g.px(X, Y, 2, 3 - t, '#ffffff' + a.toString(16).padStart(2, '0')); } }

const zig = (x, y, pts) => pts.map(([a, b]) => [x + a, y + b]);
const SK = '#cf8a5c', BR = '#3a2140';
export const PEOPLE = {
  hero: { skin: SK, leg: '#46539a', shoe: '#ffffff', sole: '#ff8a3d', top: '#ff8a3d', top2: '#f07a2c', bc: BR,
    hair(g, x, y, v) {
      const c = '#452a4e';
      if (v === 'back') return g.part(k => k.e(x, y - 2, 18.8, 16.4).poly(zig(x, y, [[-17, 4], [17, 4], [14, 14], [9, 11], [5, 16], [0, 12], [-5, 16], [-9, 11], [-14, 14]])).poly(zig(x, y, [[-5, -17], [-2, -25], [2, -20], [8, -23], [7, -15]])), c, { hi: 2, lo: 2 }).px(x - 9, y - 12, 8, 2, '#7a5285').px(x - 12, y - 8, 4, 2, '#7a5285');
      if (v === 'side') return g.part(k => k.e(x - .5, y - 3, 18.8, 16).poly(zig(x, y, [[-6, -17], [-4, -25], [1, -20], [6, -24], [7, -15]])).cut(q => q.poly(zig(x, y, [[1, 5], [2, -1], [5, -5], [8, -1], [12, -6], [16, -2], [22, 0], [22, 22], [-3, 22], [-3, 9]])).r(x - 20, y + 10, 30, 14)), c, { hi: 2, lo: 1 }).px(x - 9, y - 13, 8, 2, '#7a5285').px(x - 13, y - 8, 4, 2, '#7a5285');
      g.part(k => k.e(x, y - 3, 18.8, 16).poly(zig(x, y, [[-6, -16], [-2, -25], [2, -20], [8, -24], [8, -14]])).cut(q => q.poly(zig(x, y, [[-15, 3], [-12, -4], [-9, 0], [-5, -7], [-1, -2], [3, -7], [7, -1], [11, -6], [15, 3], [22, 7], [22, 22], [-22, 22], [-22, 7]]))), c, { hi: 2, lo: 1 }).px(x - 9, y - 13, 8, 2, '#7a5285').px(x + 3, y - 14, 4, 2, '#7a5285');
    },
    cloth(g, P, sh, hip, v) {
      if (v === 'side') return g.part(k => k.r(-1, hip - 8, 9, 8, 2), '#f07a2c', { hi: 1, lo: 1 }).part(k => k.e(-4, sh + 1, 8, 4.6), '#f07a2c', { lo: 1 }).part(k => k.e(3, sh + 3, 3, 3.6), '#3ddcc8', { lo: 1 });
      if (v === 'back') return g.part(k => k.poly([[-10, sh + 1], [10, sh + 1], [6, sh + 13], [0, sh + 15], [-6, sh + 13]]), '#f07a2c', { lo: 2 });
      g.part(k => k.poly([[-8, hip - 9], [8, hip - 9], [10.5, hip], [-10.5, hip]]), '#f07a2c', { lo: 1 }).part(k => k.e(0, sh + 1, 13, 5), '#f07a2c', { lo: 2 }).part(k => k.e(-10, sh + 3, 3.4, 4).e(10, sh + 3, 3.4, 4), '#3ddcc8', { lo: 1 }).px(-4, sh + 6, 1, 7, W).px(3, sh + 6, 1, 7, W).px(-5, sh + 12, 2, 2, W).px(3, sh + 12, 2, 2, W);
    } },
  client: { skin: '#dfa274', leg: '#f1dfba', shoe: '#8a4a2a', sole: '#5c2f1a', top: '#1fb8a6', bc: '#241a2c', mouth: 'grin',
    hair(g, x, y) { g.part(k => k.e(x, y - 4, 18.4, 14.6).poly(zig(x, y, [[-15, -12], [-8, -22], [6, -25], [17, -20], [20, -11], [14, -8]])).cut(q => q.poly(zig(x, y, [[-15.5, 0], [-13, -7], [-4, -9], [8, -7], [15.5, 0], [22, 4], [22, 22], [-22, 22], [-22, 4]]))), '#2f2238', { hi: 2, lo: 1 }).px(x - 6, y - 19, 14, 2, '#6b5578').px(x - 9, y - 15, 10, 1, '#6b5578'); g.part(k => k.r(x - 14, y - 15, 12, 7, 3).r(x + 2, y - 15, 12, 7, 3).r(x - 3, y - 13, 6, 2), '#1a1022', { hi: 0, lo: 0 }).px(x - 12, y - 14, 4, 2, '#ff9f5a').px(x + 4, y - 14, 4, 2, '#ff9f5a'); },
    cloth(g, P, sh, hip) { [[-9, 7, 0], [6, 11, 1], [-4, 14, 1], [10, 4, 0], [-10, 17, 0], [3, 19, 0], [9, 18, 1]].forEach(([a, d, k]) => { const c = k ? '#ff6d8a' : '#ffd23f', Y = sh + d; if (Y < hip + 1) g.px(a - 1, Y - 2, 2, 1, c).px(a - 2, Y - 1, 4, 2, c).px(a - 1, Y + 1, 2, 1, c).px(a, Y - 1, 1, 1, W); }); g.part(k => k.poly([[-6, sh], [6, sh], [0, sh + 10]]), '#dfa274', { hi: 0, lo: 0 }).part(k => k.poly([[-8, sh - 1], [-3, sh], [-1, sh + 8], [-6, sh + 5]]).poly([[8, sh - 1], [3, sh], [1, sh + 8], [6, sh + 5]]), '#5be0cf', { lo: 1 }); [[-3, 3], [-2, 5], [-1, 6], [0, 6], [1, 6], [2, 5], [3, 3]].forEach(([a, d]) => g.px(a, sh + d, 1, 1, '#ffd23f')); } },
  boss: { skin: '#bd7a50', leg: '#333a63', shoe: '#ffffff', sole: '#4a5bd0', top: '#4a5bd0', top2: '#4152c4', bc: '#7c768c',
    hair(g, x, y) { g.part(k => k.e(x, y - 4, 18.2, 14.8).cut(q => q.poly(zig(x, y, [[-15, 2], [-14, -5], [-8, -10], [4, -7], [13, -9], [15, 2], [22, 5], [22, 22], [-22, 22], [-22, 5]]))), '#8b8599', { hi: 2, lo: 1 }).px(x - 4, y - 16, 12, 1, '#cfc9d8').px(x - 9, y - 13, 9, 1, '#cfc9d8'); },
    extra(g, P, x, y) { g.part(k => k.r(x - 13, y - 4, 11, 10, 2.5).r(x + 2, y - 4, 11, 10, 2.5).cut(q => q.r(x - 11.5, y - 2.5, 8, 7, 1.5).r(x + 3.5, y - 2.5, 8, 7, 1.5)).r(x - 2, y - 1, 4, 2), INK, { hi: 0, lo: 0, line: null }).px(x - 11, y - 2, 2, 2, '#ffffffcc').px(x + 4, y - 2, 2, 2, '#ffffffcc'); g.part(k => k.e(x, y - 5, 20.4, 17).cut(q => q.e(x, y - 4, 18.4, 15.4).r(x - 24, y - 2, 48, 30)), '#3a2a4a', { hi: 1, lo: 0 }).part(k => k.r(x - 21, y - 2, 6, 11, 2.5), '#3ddcc8', { lo: 1 }).part(k => k.c(x - 18, y + 8, x - 10, y + 13, 1), '#3a2a4a', { hi: 0, lo: 0 }).part(k => k.e(x - 8.5, y + 13, 2), INK, { hi: 0, lo: 0 }); },
    cloth(g, P, sh, hip) { g.part(k => k.poly([[-6, sh], [6, sh], [3, sh + 16], [-3, sh + 16]]), W, { hi: 0, lo: 0 }).part(k => k.poly([[-2.4, sh + 1], [2.4, sh + 1], [3.4, sh + 13], [0, sh + 17], [-3.4, sh + 13]]), '#e5384f', { lo: 1 }).part(k => k.poly([[-9, sh], [-5, sh], [-1, sh + 16], [-8, sh + 9]]).poly([[9, sh], [5, sh], [1, sh + 16], [8, sh + 9]]), '#6474e6', { lo: 1 }).px(6, sh + 9, 4, 2, '#ffd23f').px(-1, hip - 1, 2, 2, '#ffd23f'); } },
  mil: { skin: '#cf8a5c', top: '#d62d86', top2: '#d62d86', short: 1, bangle: 1, skirt: '#e8469b', hem: '#ffd23f', shoe: '#ffb52e', bc: '#2f1b28', lash: 1, mouth: 'lips',
    behind(g, P, x, y) { g.part(k => k.e(x, y - 18, 11, 8), '#3b2031', { hi: 2, lo: 2 }); for (let i = -4; i <= 4; i++) g.part(k => k.e(x + i * 2.8, y - 13.5 - Math.sqrt(Math.max(0, 20 - i * i)) * 1.1, 1.9), W, { hi: 0, lo: 1, line: '#b9aecb' }); },
    hair(g, x, y) { g.part(k => k.e(x, y - 3.6, 18.4, 15.4).cut(q => q.poly(zig(x, y, [[0, -11], [6, -8], [12, -3], [15, 4], [16, 9], [22, 10], [22, 22], [-22, 22], [-22, 10], [-16, 9], [-15, 4], [-12, -3], [-6, -8]]))), '#3b2031', { hi: 2, lo: 1 }).px(x, y - 18, 1, 7, '#e5384f').px(x - 10, y - 13, 6, 1, '#70485e').px(x + 5, y - 13, 6, 1, '#70485e'); g.part(k => k.e(x + 13, y - 14, 4.6), '#ff8a3d', { lo: 1 }).part(k => k.e(x + 13, y - 14, 1.8), '#ffd23f', { hi: 0, lo: 0 }); },
    extra(g, P, x, y) { g.px(x - 1, y - 5, 2, 3, '#e5384f').px(x + 3, y + 6, 2, 2, '#ffd23f'); for (const s of [-1, 1]) g.part(k => k.e(x + s * 17.4, y + 9, 2).poly([[x + s * 17.4 - 3, y + 14], [x + s * 17.4 + 3, y + 14], [x + s * 17.4 + 1, y + 10], [x + s * 17.4 - 1, y + 10]]), '#ffd23f', { lo: 1 }); },
    cloth(g, P, sh, hip) { g.px(-8, hip - 6, 16, 4, '#cf8a5c'); g.part(k => k.poly([[-13, sh + 1], [-3, sh], [13, hip - 4], [14, hip + 5], [6, hip + 3], [-11, sh + 12]]), '#ff77b6', { lo: 2 }); g.i.l(g.X(-3, sh), g.Y(sh + 1), g.X(13, hip), g.Y(hip - 4), '#ffd23f', 2); for (const [a, d] of [[-8, 7], [-3, 9], [3, 13], [8, 18]]) g.px(a, sh + d, 2, 2, '#ffd23f'); [[-6, 1], [-5, 3], [-3, 5], [-1, 6], [1, 6], [3, 5], [5, 3], [6, 1]].forEach(([a, d]) => g.px(a, sh + d, 2, 2, '#ffd23f')); g.px(0, sh + 8, 2, 2, '#e5384f'); } },
  grandma: { skin: '#c78d66', top: '#8f7cd6', top2: '#8f7cd6', short: 1, skirt: '#a897ea', hem: '#fffaf0', hem2: '#8f7cd6', shoe: '#7a4a2a', bc: '#e2d8e8', mouth: 'smile',
    behind(g, P, x, y) { g.part(k => k.e(x, y - 17, 9.6, 7.4), '#ebe2f0', { hi: 1, lo: 2 }).px(x - 4, y - 20, 8, 1, '#c3b5cf'); },
    hair(g, x, y) { g.part(k => k.e(x, y - 3.6, 18.4, 15.4).cut(q => q.poly(zig(x, y, [[0, -10], [7, -8], [13, -2], [15.5, 5], [22, 7], [22, 22], [-22, 22], [-22, 7], [-15.5, 5], [-13, -2], [-7, -8]]))), '#f7f1f9', { hi: 0, lo: 2 }).px(x, y - 18, 1, 7, '#c3b5cf').px(x - 11, y - 12, 7, 1, '#c3b5cf').px(x + 5, y - 12, 7, 1, '#c3b5cf').px(x - 13, y - 8, 4, 1, '#c3b5cf').px(x + 10, y - 8, 4, 1, '#c3b5cf'); },
    extra(g, P, x, y) { g.part(k => k.e(x - 7.4, y + 1, 7.4).e(x + 7.4, y + 1, 7.4).cut(q => q.e(x - 7.4, y + 1, 5.8).e(x + 7.4, y + 1, 5.8)).r(x - 2, y, 4, 2), '#7a4a2a', { hi: 0, lo: 0, line: null }).px(x - 11, y - 3, 2, 3, '#ffffffaa').px(x + 4, y - 3, 2, 3, '#ffffffaa').px(x - 10, y + 11, 2, 1, '#9a6544').px(x + 8, y + 11, 2, 1, '#9a6544').px(x - 4, y - 7, 8, 1, '#a5714d'); },
    cloth(g, P, sh, hip) { g.part(k => k.poly([[-13, sh + 1], [-2, sh], [13, hip - 5], [14, hip + 5], [6, hip + 3], [-12, sh + 13]]), '#c3b5f7', { lo: 2 }); g.i.l(g.X(-2, sh), g.Y(sh + 1), g.X(13, hip), g.Y(hip - 5), '#fffaf0', 2); } },
};

// ---------- requests: chat messages with legs ----------
export function req(o, q = {}) {
  const P = { bob: 0, sx: 1, sy: 1, lean: 0, jump: 0, fl: [-13, 0], fr: [13, 0], hl: null, hr: null, eye: o.eye || 'open', mouth: o.mouth || 'smile', brow: o.brow || 0, look: 0, ph: 0, ...q };
  const g = new Rig(150, 130, 75, 116 - P.jump, P), b = P.bob, w = o.w || 68, h = o.h || 38, y0 = -18 - h + b, cy = y0 + h * .4, LG = '#4a2454';
  const arm = (s, t) => { const a = [s * (w / 2 - 1), y0 + h * .6], H = t || [s * (w / 2 + 8), y0 + h * .86 - b], [X, Y] = reach(a[0], a[1], H[0], H[1] + b, 8), e = ik(a[0], a[1], X, Y, 8, -s); g.part(k => k.c(a[0], a[1], e[0], e[1], 1.7).c(e[0], e[1], X, Y, 1.7), LG, { hi: 0, lo: 0 }).part(k => k.e(X, Y, 3.6), W, { lo: 1 }); return [X, Y]; };
  o.back?.(g, P, y0, w, h);
  for (const [s, f] of [[-1, P.fl], [1, P.fr]]) { const kn = ik(s * 13, -20 + b, f[0], f[1] - 5, 8.4, P.face === -1 ? 1 : -1); g.part(k => k.c(s * 13, -20 + b, kn[0], kn[1], 2.2).c(kn[0], kn[1], f[0], f[1] - 5, 2.2), LG, { hi: 0, lo: 0 }).px(f[0] - 2, f[1] - 9, 5, 2, W).part(k => k.r(f[0] - (P.face === -1 ? 9 : 5), f[1] - 7, 14, 7, 3.4), o.shoe, { lo: 1 }).px(f[0] - (P.face === -1 ? 8 : 4), f[1] - 1, 12, 1, W); }
  g.part(k => k.r(-w / 2, y0, w, h, 11).poly([[-w / 2 + 5, y0 + h - 8], [-w / 2 - 6, y0 + h + 6], [-w / 2 + 22, y0 + h - 1]]), o.c, { hi: 2, lo: 4 });
  g.px(-w / 2 + 9, y0 + 3, 16, 2, '#ffffffbb').px(-w / 2 + 6, y0 + 5, 3, 2, '#ffffffbb');
  if (!o.notime) { const X = w / 2 - 28, Y = y0 + h - 9; g.i.t('5:59', g.X(X, Y), g.Y(Y), o.tc || '#8d7fa6'); const tx = Math.round(g.X(X + 18, Y)), ty = Math.round(g.Y(Y)); for (const d of [0, 3]) g.i.p(tx + d, ty + 3, o.tk || '#3aa7e0').p(tx + d + 1, ty + 4, o.tk || '#3aa7e0').p(tx + d + 2, ty + 3, o.tk || '#3aa7e0').p(tx + d + 3, ty + 2, o.tk || '#3aa7e0').p(tx + d + 4, ty + 1, o.tk || '#3aa7e0'); }
  const fx = P.look * 2 + (o.fx || 0); eyes(g, P.eye, fx, cy - 2, o.gap || 10, { brow: P.brow, bc: P.brow ? INK : 'none', look: P.look }); mouth(g, P.mouth, fx, cy + 9); if (!o.noblush) g.px(fx - 19, cy + 4, 5, 2, '#ff8fa088').px(fx + 14, cy + 4, 5, 2, '#ff8fa088');
  arm(-1, P.hl); arm(1, P.hr); o.front?.(g, P, y0, w, h, cy);
  if (P.hat) { const X = 12, Y = y0 + 2; g.part(k => k.poly([[X - 11, Y], [X + 11, Y], [X + 2, Y - 21], [X - 2, Y - 21]]), P.hat, { lo: 3 }).part(k => k.poly([[X - 8, Y - 6], [X + 8, Y - 6], [X + 6, Y - 11], [X - 6, Y - 11]]), '#ffffff', { hi: 0, lo: 0, line: null }).part(k => k.e(X, Y - 22, 3.6), '#ffd23f', { lo: 1 }); }
  if (P.stars >= 0) for (let i = 0; i < 3; i++) { const t = (P.stars + i / 3) * Math.PI * 2, X = Math.cos(t) * 26, Y = y0 - 7 + Math.sin(t) * 5; g.part(k => k.poly([[X, Y - 5], [X + 1.6, Y - 1.4], [X + 5, Y], [X + 1.6, Y + 1.4], [X, Y + 5], [X - 1.6, Y + 1.4], [X - 5, Y], [X - 1.6, Y - 1.4]]), '#ffd23f', { lo: 0 }); }
  return g.i.outline();
}
const heartP = (x, y, s) => k => k.e(x - s * .5, y, s * .62).e(x + s * .5, y, s * .62).poly([[x - s * 1.08, y + s * .2], [x + s * 1.08, y + s * .2], [x, y + s * 1.5]]);
export const REQS = {
  small: { c: '#ffffff', shoe: '#ff8a3d' },
  urgent: { c: '#ff6161', shoe: '#3a2a4a', tc: '#7a1230', tk: '#ffffff', brow: 'angry', mouth: 'teeth', fx: -5, noblush: 1,
    back(g, P, y0) { const on = P.ph % 1 < .5; g.part(k => k.r(-9, y0 - 3, 18, 5, 1), '#3a2a4a', { lo: 0 }).part(k => k.e(0, y0 - 3, 7.5, 8).cut(q => q.r(-9, y0 - 3, 18, 12)), on ? '#ffd23f' : '#ff8a3d', { hi: 2, lo: 0 }); if (on) for (const [a, d] of [[-14, -12], [14, -12], [0, -17]]) g.part(k => k.c(a, y0 + d, a * 1.3, y0 + d * 1.35, 1.2), '#ffd23f', { hi: 0, lo: 0 }); },
    front(g, P, y0, w, h, cy) { for (const a of [20, 26]) g.part(k => k.poly([[a - 2.4, cy - 12], [a + 2.4, cy - 12], [a + 1.4, cy + 1], [a - 1.4, cy + 1]]).e(a, cy + 5, 2), '#ffe45c', { lo: 0, line: '#7a1230' }); } },
  loveit: { c: '#ffc2da', shoe: '#e0318c', tc: '#a83a6e', tk: '#e0318c', eye: 'heart',
    back(g, P, y0) { for (let i = 0; i < 2; i++) { const t = (P.ph + i / 2) % 1; g.part(heartP(20 - i * 44 + Math.sin(t * 6.3) * 3, y0 - 2 - t * 18, 5 * (1 - t * .5)), '#ff5d8a', { lo: 1 }); } } },
  also: { c: '#8fd0ff', shoe: '#ffffff', tc: '#2a5f94', tk: '#ffffff', fx: -8, gap: 9, mouth: 'flat',
    front(g, P, y0, w, h, cy) { g.part(k => k.e(23, cy - 1, 8.4), '#2f7fd0', { lo: 2 }).part(k => k.r(18, cy - 2.5, 10, 3).r(21.5, cy - 6, 3, 10), W, { hi: 0, lo: 0, line: null }); } },
};
export function voice(q = {}) {
  const P = { bob: 0, sx: 1, sy: 1, lean: 0, ph: 0, roll: 0, ...q }, g = new Rig(170, 100, 85, 88, P), b = P.bob;
  for (const x of [-34, 0, 34]) { g.part(k => k.e(x, -6, 6.4), '#3a2a4a', { hi: 1, lo: 1 }).part(k => k.e(x, -6, 2.6), '#cfc6da', { hi: 0, lo: 0 }); const a = P.roll * 6.283; g.px(x + Math.cos(a) * 4 - 1, -6 + Math.sin(a) * 4 - 1, 2, 2, '#ffd23f'); }
  g.part(k => k.r(-58, -46 + b, 116, 36, 13).poly([[-52, -18 + b], [-66, -4 + b], [-34, -11 + b]]), '#62d98e', { hi: 2, lo: 4 }).px(-46, -43 + b, 20, 2, '#ffffffaa');
  g.part(k => k.e(-39, -28 + b, 12), W, { lo: 2 }).part(k => k.poly([[-43, -35 + b], [-31, -28 + b], [-43, -21 + b]]), INK, { hi: 0, lo: 0 });
  for (let i = 0; i < 17; i++) { const h = 5 + Math.abs(Math.sin(i * 1.7) * 11 + Math.sin(i * .9 + P.ph * 6.283) * 8); g.px(-21 + i * 4, -29 + b - h / 2, 2, h, i / 17 < (P.ph + .25) % 1 ? INK : W); }
  g.i.t('4:37', g.X(34, 0), g.Y(-19 + b), '#14532d'); eyes(g, 'open', -39, -52 + b, 6, { bc: 'none' }); return g.i.outline();
}
export function clear(q = {}) {
  const P = { bob: 0, sx: 1, sy: 1, lean: 0, fl: [-5, 0], fr: [5, 0], ph: 0, eye: 'happy', ...q }, g = new Rig(70, 70, 35, 62, P), b = P.bob;
  for (const [s, f] of [[-1, P.fl], [1, P.fr]]) g.part(k => k.c(s * 5, -13 + b, f[0], f[1] - 4, 1.8), '#0e6e64', { hi: 0, lo: 0 }).part(k => k.r(f[0] - 4, f[1] - 5, 9, 5, 2.4), '#1fb8a6', { lo: 1 });
  g.part(k => k.r(-15, -40 + b, 30, 28, 9), '#d6fff6', { hi: 0, lo: 3 }).part(k => k.c(-6, -21 + b, -1, -17 + b, 2).c(-1, -17 + b, 8, -26 + b, 2), '#128878', { hi: 0, lo: 0 }); eyes(g, P.eye, 0, -33 + b, 5, { bc: 'none' }); return g.i.outline();
}

// ---------- things ----------
export function cat(q = {}) { const P = { br: 0, tail: 0, eye: 'blink', z: -1, sx: 1, sy: 1, lean: 0, ...q }, g = new Rig(90, 70, 40, 60, P), o = '#ff9f45', d = '#e07b2a', r = P.br; g.part(k => k.c(20, -5, 27, -7 - P.tail, 3).c(27, -7 - P.tail, 24, -13 - P.tail * 1.6, 3), o).part(k => k.e(4, -9 - r * .5, 21, 9 + r), o, { lo: 3 }); for (const x of [2, 9, 16]) g.part(k => k.c(x, -17 - r * 1.2, x + 1, -10, 1.4), d, { hi: 0, lo: 0, line: null }); g.part(k => k.poly([[-26, -15], [-24, -26], [-17, -19]]).poly([[-8, -19], [-4, -26], [-3, -14]]), o).part(k => k.e(-15, -12, 12, 9.4), o, { lo: 2 }).part(k => k.poly([[-24, -19], [-23, -23], [-20, -19]]).poly([[-8, -19], [-6, -23], [-5, -18]]), '#ffb8a8', { hi: 0, lo: 0, line: null }); g.px(-17, -20, 1, 4, d).px(-14, -21, 1, 5, d).px(-11, -20, 1, 4, d); eyes(g, P.eye, -15, -13, 5, { bc: 'none' }); g.px(-16, -10, 2, 1, '#e5566b').px(-17, -9, 1, 1, INK).px(-14, -9, 1, 1, INK).px(-28, -10, 4, 1, W).px(-28, -8, 4, 1, W).px(-6, -10, 4, 1, W); g.part(k => k.e(-8, -2, 5, 2.6), o, { lo: 1 }); g.i.outline(); if (P.z >= 0) for (let i = 0; i < 2; i++) { const t = (P.z + i / 2) % 1; if (t < .9) g.i.t('Z', g.X(-4 + t * 10, 0), g.Y(-30 - t * 18), '#6a3a78', t > .4 ? 2 : 1); } return g.i; }
export function chai(ph = 0) { const g = new Rig(40, 52, 20, 46, {}); g.part(k => k.e(0, -2, 13, 4), '#f7f1f9', { lo: 1 }).part(k => k.poly([[-8.5, -24], [8.5, -24], [6.5, -3], [-6.5, -3]]), '#e4f4ff', { lo: 1 }).part(k => k.poly([[-7, -19], [7, -19], [5.6, -4], [-5.6, -4]]), '#d98a45', { lo: 2, line: null }).px(-7, -19, 14, 2, '#f3c58f').px(4, -21, 2, 14, '#ffffffbb').px(-6, -12, 12, 1, '#b86a2c'); g.i.outline(); steam(g, -1, -27, ph); steam(g, 2, -25, (ph + .4) % 1); return g.i; }
export function word(q = {}) { const P = { sx: 1, y: 0, sp: -1, ...q }, g = new Rig(80, 52, 40, 40 + P.y, { sx: P.sx }), c = P.sx < .35 ? '#c9861a' : '#ffd23f'; g.part(k => k.r(-28, -24, 56, 20, 3).cut(q => q.e(-28, -14, 3).e(28, -14, 3)), c, { hi: 2, lo: 2, line: null }); if (P.sx > .35) { for (const [x, w] of [[-19, 12], [-4, 8], [7, 12]]) g.px(x, -16, w, 3, '#7a4a00'); g.px(-22, -20, 44, 1, '#fff6c9').px(-22, -8, 44, 1, '#e0a21a'); } g.i.outline('#7a4a00'); if (P.sp >= 0) for (let i = 0; i < 3; i++) { const t = (P.sp + i / 3) % 1, X = [-24, 22, 2][i], Y = [-28, -30, -2][i], s = Math.round(Math.sin(t * 3.14) * 3); if (s > 0) g.px(X, Y - s, 1, s * 2 + 1, W).px(X - s, Y, s * 2 + 1, 1, W); } return g.i; }
export function pileOf(n, sway = 0, drop = 0) { const g = new Rig(80, 80, 40, 74, {}); for (let i = 0; i < n; i++) { const X = [0, 3, -2, 2, -3, 1, -1, 3][i % 8] + sway * (i / 8) ** 1.4 * 9, Y = -i * 7 - (i === n - 1 ? drop : 0); g.part(k => k.r(X - 19, Y - 7, 38, 7, 1), PAPER[i % 8], { hi: 0, lo: 2, line: '#7d6f98' }).px(X - 15, Y - 5, 16, 1, '#9a8fb0').px(X - 15, Y - 3, 10, 1, '#b9aecb').px(X + 8, Y - 5, 7, 3, i % 3 ? '#b9aecb' : '#e5384f'); } return g.i.outline(); }
export function lift(open = 0, ding = 0) {
  const m = new Img(76, 88), ln = INK, B = (x, y, w, h, c, o = {}) => m.part(k => k.r(x, y, w, h, o.q || 0), c, { line: ln, ...o });
  B(2, 2, 72, 85, '#8a84a3', { hi: 2, lo: 2 }); B(9, 19, 58, 68, '#3a2a4a', { hi: 0, lo: 0 });
  if (open > 0) { m.r(10, 20, 56, 66, '#ffe7a3').r(10, 20, 56, 8, '#fff6d8').r(10, 74, 56, 12, '#d9a566').r(10, 74, 56, 1, '#8a4a2a').r(20, 30, 36, 30, '#fff3cf').r(20, 30, 36, 1, '#e0b95e').r(20, 59, 36, 1, '#e0b95e').r(12, 62, 52, 2, '#b98b3e'); for (let x = 12; x < 66; x += 9) m.r(x, 76, 1, 10, '#b98b5e'); }
  const w = 28 * (1 - open); if (w > 1) for (const s of [0, 1]) { const x = s ? 66 - w : 10; m.r(x, 20, w, 66, '#b9c0d6').r(x, 20, 2, 66, '#e4e9f5').r(x + w - 2, 20, 2, 66, '#8f97b3'); if (w > 14) { m.r(x + w / 2 - 1, 24, 1, 56, '#cfd6e6').r(x + w / 2 + 3, 24, 1, 56, '#a5adc8'); m.l(x + 5, 40, x + 5 + Math.min(10, w - 8), 30, '#e4e9f5'); } m.r(s ? x - 1 : x + w, 20, 1, 66, INK); }
  B(22, 5, 32, 11, '#1d0f26', { hi: 0, lo: 0 }); m.t(open || ding ? 'UP' : '--', 27, 8, open || ding ? '#7dff9b' : '#ff6d6d').r(44, 8, 5, 5, open || ding ? '#7dff9b' : '#ff6d6d'); if (ding) for (const [a, b, c, d] of [[56, 8, 62, 4], [57, 11, 64, 11], [20, 8, 14, 4], [19, 11, 12, 11]]) m.l(a, b, c, d, '#7dff9b', 2);
  B(69, 46, 4, 11, '#3a2a4a', { hi: 0, lo: 0, line: null }); m.r(70, 48, 2, 2, open || ding ? '#7dff9b' : '#ffd23f').r(70, 53, 2, 2, '#ffffff'); return m;
}
