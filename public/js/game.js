// The room: you, the requests, the words, and how they are drawn. No menus in here.
import { CFG, clip, rand } from './config.js';
import * as audio from './audio.js';

export const IMG = {};
export const ANIM = {};
const IMAGES = ['mv_you', 'mv_people', 'mv_requests', 'mv_things', 'room_title', 'room_cafe', 'room_office', 'room_wedding', 'room_kitchen', 'word', 'chai'];

export async function loadArt(progress) {
  const meta = await (await fetch('/assets/mv.json')).json();
  for (const [sheet, m] of Object.entries(meta)) for (const a of m.list) ANIM[a.key] = { ...a, sheet: `mv_${sheet}`, total: a.ms.reduce((x, y) => x + y, 0) };
  let done = 0;
  await Promise.all(IMAGES.map((n) => new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => { IMG[n] = i; progress?.(++done / IMAGES.length); res(); };
    i.onerror = rej;
    i.src = `/assets/${n}.png`;
  })));
}

export function frameAt(key, ms) {
  const a = ANIM[key];
  let t = ms;
  if (a.loop) {
    const skip = a.from ? a.ms.slice(0, a.from).reduce((x, y) => x + y, 0) : 0;
    if (t >= a.total) t = skip + ((t - skip) % (a.total - skip));
  } else if (t >= a.total) return a.n - 1;
  for (let i = 0; i < a.n; i++) { t -= a.ms[i]; if (t < 0) return i; }
  return a.n - 1;
}

export function drawAnim(ctx, key, ms, x, y, o = {}) {
  const a = ANIM[key], f = o.frame ?? frameAt(key, ms), s = o.scale ?? 1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(o.flip ? -s : s, s);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(IMG[a.sheet], f * a.w, a.y, a.w, a.h, -a.ax, -a.ay, a.w, a.h);
  ctx.restore();
}

const INK = '#2b1533';
// a clean patch of each floor [x, y, w, h], repeated below the room on tall phone screens
const FLOOR_PATCH = { cafe: [230, 320, 190, 40], office: [200, 320, 160, 40], wedding: [160, 320, 160, 40], kitchen: [64, 296, 128, 64] };
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.5);
const clampX = (x) => Math.max(CFG.walk.x0, Math.min(CFG.walk.x1, x));
const clampY = (y) => Math.max(CFG.walk.y0, Math.min(CFG.walk.y1, y));

export class World {
  constructor(canvas, tags, hooks) {
    this.ctx = canvas.getContext('2d');
    this.tags = tags;
    this.hooks = hooks;
    this.input = { x: 0, y: 0, ask: false };
    this.settings = { shake: 0.7, flash: true, motion: true, easy: false };
    this.view = { scale: 1.5, camX: 0 };
    this.active = false;
    this.time = 0;
    this.decor = null;
    this.floor = null;
  }

  // a room that only plays behind a menu
  scene(room, actors = []) {
    this.active = false;
    this.clearTags();
    this.floor = null;
    this.decor = { room, actors };
  }

  clearTags() { this.tags.textContent = ''; }

  start(o) {
    this.clearTags();
    this.decor = null;
    const up = o.upgrades || [];
    this.o = o;
    this.floor = o.floor;
    this.up = new Set(up);
    this.data = o.data;
    this.hero = { x: o.floor.start[0], y: o.floor.start[1], vx: 0, vy: 0, anim: 'hero-idle', t: 0, lock: 0, flip: false, inv: 0 };
    this.papers = o.papers || 0;
    this.paperTime = 0;
    this.freeUsed = false;
    this.reqs = [];
    this.warnings = [];
    this.words = [];
    this.fx = [];
    this.follow = [];
    this.need = o.need || 0;
    this.got = this.up.has('brief') && this.need ? 1 : 0;
    this.liftOpen = false;
    this.liftT = 0;
    this.left = false;
    this.noCd = 0;
    this.askT = 0;
    this.spawnT = o.tutorial ? 1.2 : 2.2;
    this.tutorial = o.tutorial ? 'ask' : null;
    this.taughtNo = !o.tutorial;
    this.noHint = 0;
    this.chai = null;
    this.chaiT = CFG.chaiAt[0] + Math.random() * (CFG.chaiAt[1] - CFG.chaiAt[0]);
    this.freeze = 0;
    this.shake = 0;
    this.flash = 0;
    this.twist = null;
    this.twistT = o.endless ? 1e9 : 11;
    this.lineNo = 0;
    this.person = { anim: o.floor.anim, t: 0, lock: 0 };
    this.say = null;
    this.stepT = 0;
    this.buriedDone = false;
    this.time = 0;
    this.active = true;
  }

  // ---------- tags (speech bubbles are HTML so the text stays sharp) ----------
  tag(cls, text) {
    const el = document.createElement('div');
    el.className = `tag ${cls}`;
    el.textContent = text;
    this.tags.appendChild(el);
    return el;
  }

  place(el, x, y) {
    let px = x, py = y;
    if (this.tilt) {
      const c = Math.cos(this.tilt), s = Math.sin(this.tilt), dx = (x - 320) * 1.13, dy = (y - 180) * 1.13;
      px = 320 + dx * c - dy * s; py = 180 + dx * s + dy * c;
    }
    const k = this.view.scale, sx = (px - this.view.camX) * k, sy = py * k, w = this.view.width || 960;
    const half = (el._w ||= el.offsetWidth) / 2;
    el.style.transform = `translate(${Math.round(Math.max(half + 4, Math.min(w - half - 4, sx)))}px, ${Math.round(Math.max(96, sy))}px) translate(-50%, -100%)`;
    el.style.visibility = sx < -40 || sx > w + 40 ? 'hidden' : '';
  }

  speak(text, secs = 3) {
    this.say?.el.remove();
    this.say = { el: this.tag('person', text), t: secs };
    this.say.el.style.background = this.floor.bubble;
    this.say.el.style.color = this.floor.ink;
  }

  // ---------- spawning ----------
  edgePoint() {
    for (let i = 0; i < 20; i++) {
      const side = Math.floor(Math.random() * 3);
      const p = side === 0 ? { x: 36, y: clampY(130 + Math.random() * 210) } : side === 1 ? { x: 604, y: clampY(160 + Math.random() * 180) } : { x: 80 + Math.random() * 480, y: 344 };
      if (dist(p, this.hero) > 170) return p;
    }
    return { x: this.hero.x > 320 ? 36 : 604, y: 300 };
  }

  pickType() {
    let mix = this.o.endless ? (this.o.wave < 2 ? CFG.mix[0] : this.o.wave < 4 ? CFG.mix[1] : CFG.mix[2]) : CFG.mix[this.o.index];
    let t = rand(mix);
    if (t === 'voice' && this.up.has('dnd') && Math.random() < 0.5) t = 'small';
    return t;
  }

  warn(type) {
    const p = type === 'voice' ? { x: this.hero.x > 320 ? 30 : 610, y: clampY(this.hero.y + (Math.random() * 40 - 20)) } : this.edgePoint();
    this.warnings.push({ ...p, type, t: 0 });
    if (type === 'voice' && this.floor.who === 'mil') { this.person.anim = 'mil-voice'; this.person.t = 0; this.person.lock = 0.8; }
    else if (this.floor.who === 'client') { this.person.anim = 'client-small-change'; this.person.t = 0; this.person.lock = 0.6; }
  }

  line(type) {
    const list = this.data.changes;
    const raw = list[this.lineNo++ % list.length];
    const low = raw.charAt(0).toLowerCase() + raw.slice(1);
    if (type === 'urgent') return /^urgent/i.test(raw) ? raw : `URGENT: ${low}`;
    if (type === 'also') return /^also/i.test(raw) ? raw : `Also, ${low}`;
    if (type === 'loveit') return /love it/i.test(raw) ? raw : `Love it! But ${low}`;
    if (type === 'voice') return /voice note/i.test(raw) ? raw : `Voice note, ${1 + Math.floor(Math.random() * 6)} min ${10 + Math.floor(Math.random() * 49)} s`;
    return raw;
  }

  addReq(type, x, y, text, small = false) {
    const def = CFG.req[type];
    const r = { type, x, y, state: small ? 'walk' : 'pop', t: 0, asks: def.asks || 1, small, phase: Math.random() * 400, vx: 0, vy: 0, el: this.tag(`req ${type}`, clip(text ?? this.line(type), 52)), cool: 0 };
    if (type === 'voice') { r.vx = x < 320 ? 1 : -1; audio.sfx('voice'); }
    this.reqs.push(r);
    return r;
  }

  drop(r) { r.el.remove(); r.dead = true; }

  // ---------- your two verbs ----------
  ringRadius() { return CFG.ask.radius * (this.up.has('loud') ? 1.3 : 1) * (this.twist === 'tiny' ? 0.75 : 1); }
  noCooldown() { return this.up.has('contract') ? 3 : CFG.no.recharge; }

  sayNo() {
    if (!this.active || this.noCd > 0 || this.buriedDone || this.left) return;
    const h = this.hero;
    this.noCd = this.noCooldown();
    this.noHint = 0;
    h.anim = 'hero-no'; h.t = 0; h.lock = 0.45;
    this.fx.push({ key: 'no-wave', x: h.x, y: h.y - 10, t: 0 }, { key: 'no-word', x: h.x, y: h.y - 92, t: 0 });
    audio.sfx('no');
    this.freeze = 0.06; this.shake = 6;
    let followers = 0;
    for (const r of [...this.reqs]) {
      if (r.state === 'calm' || r.state === 'leave' || r.state === 'paper') continue;
      if (dist(r, h) > CFG.no.radius) continue;
      if (r.type === 'voice') { r.vx = r.x < h.x ? -1 : 1; continue; }
      const d = Math.max(1, Math.hypot(r.x - h.x, r.y - h.y));
      const ux = (r.x - h.x) / d, uy = (r.y - h.y) / d;
      if (r.type === 'also' && !r.small) {
        for (const s of [-1, 1]) {
          const n = this.addReq('also', clampX(r.x + ux * 50 + s * 34), clampY(r.y + uy * 40), r.el.textContent, true);
          n.state = 'no'; n.kx = ux * CFG.no.push; n.ky = uy * CFG.no.push * 0.6;
        }
        this.drop(r);
      } else {
        r.state = 'no'; r.t = 0; r.kx = ux * CFG.no.push; r.ky = uy * CFG.no.push * 0.6;
      }
      followers++;
    }
    this.warnings = this.warnings.filter((w) => w.type === 'voice' || dist(w, h) > CFG.no.radius);
    if (followers) this.follow.push({ t: CFG.no.followDelay, n: this.up.has('receipts') ? 1 : CFG.no.followups });
    this.hooks.no?.();
  }

  askStep(dt) {
    const h = this.hero;
    const holding = this.input.ask && h.lock <= 0 && !this.buriedDone;
    if (!holding) { if (this.askT) audio.hum(false); this.askT = 0; return; }
    if (!this.askT) audio.hum(true);
    this.askT = Math.min(CFG.ask.time, this.askT + dt);
    if (this.askT < CFG.ask.time) return;
    const R = this.ringRadius();
    const inRing = this.reqs.filter((r) => r.type !== 'voice' && !r.cool && ['walk', 'tell', 'dash', 'dizzy', 'no'].includes(r.state) && Math.hypot(r.x - h.x, (r.y - h.y) / 0.62) < R);
    if (!inRing.length) return;
    audio.hum(false);
    this.askT = 0;
    for (const r of inRing) {
      this.hooks.asked?.();
      r.asks--;
      if (r.asks > 0) { r.cool = 0.5; r.state = 'walk'; r.el.textContent = 'Ask me once more…'; r.el._w = 0; audio.sfx('calm', 1.3); continue; }
      r.state = 'calm'; r.t = 0; r.el.remove();
      audio.sfx('calm');
      this.shake = Math.max(this.shake, 2);
      if (this.need && this.got + this.words.length < this.need) {
        this.words.push({ x: clampX(r.x), y: clampY(r.y + 6), t: 0 });
      }
    }
    if (this.tutorial === 'ask') this.tutorial = null;
  }

  hit(r) {
    const h = this.hero, def = CFG.req[r.type];
    r.state = 'paper'; r.t = 0; r.el.remove();
    h.inv = CFG.hero.safe;
    h.anim = 'hero-hit'; h.t = 0; h.lock = 0.4;
    this.input.ask = false;
    audio.sfx('hit');
    this.freeze = 0.06; this.shake = 6;
    if (this.settings.flash) this.flash = 0.08;
    let n = def.papers;
    if (this.up.has('halfup') && !this.freeUsed) { n--; this.freeUsed = true; this.fx.push({ text: 'Half upfront!', x: h.x, y: h.y - 90, t: 0 }); }
    if (this.tutorial === 'ask') this.tutorial = null;
    if (!n) return;
    this.papers = Math.min(CFG.maxPapers, this.papers + n);
    this.paperTime += n * CFG.paperMinutes;
    this.fx.push({ text: `+${n} h`, x: h.x, y: h.y - 92, t: 0 });
    this.hooks.lost?.(n * CFG.paperMinutes);
    if (this.papers >= CFG.maxPapers) {
      this.buriedDone = true;
      h.anim = 'hero-buried'; h.t = 0;
      this.shake = 11; this.freeze = 0.12;
      audio.sfx('buried');
      for (const q of this.reqs) q.el.remove();
      setTimeout(() => this.buriedDone && this.hooks.buried?.(), 1100);
    }
  }

  // ---------- one step ----------
  update(dt) {
    this.time += dt;
    if (!this.active) return;
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.shake = Math.max(0, this.shake - dt * 22);
    this.flash = Math.max(0, this.flash - dt);
    const h = this.hero;
    h.t += dt * 1000;
    h.lock = Math.max(0, h.lock - dt);
    h.inv = Math.max(0, h.inv - dt);
    for (const f of this.fx) f.t += dt * 1000;
    this.fx = this.fx.filter((f) => f.t < (f.text ? 800 : ANIM[f.key].total));
    if (this.buriedDone || this.left) return;
    this.noCd = Math.max(0, this.noCd - dt);

    // walking
    let ix = this.input.x, iy = this.input.y;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }
    let sp = CFG.hero.speed * (1 - CFG.hero.paperSlow * this.papers) * (this.up.has('shoes') ? 1.15 : 1) * (this.twist === 'tiny' ? 1.2 : 1) * (this.twist === 'gold' ? 0.82 : 1);
    if (this.askT > 0) sp *= CFG.hero.askSlow;
    if (h.anim === 'hero-hit' && h.lock > 0.25) sp = 0;
    const grip = this.twist === 'ice' ? Math.min(1, dt * 2.6) : 1;
    h.vx += (ix * sp - h.vx) * grip;
    h.vy += (iy * sp * 0.8 - h.vy) * grip;
    h.x = clampX(h.x + h.vx * dt);
    h.y = clampY(h.y + h.vy * dt);
    if (h.lock <= 0) {
      let a = 'hero-idle';
      if (this.askT > 0) a = 'hero-ask';
      else if (Math.abs(ix) > 0.2) { a = 'hero-run-side'; h.flip = ix < 0; }
      else if (iy > 0.2) a = 'hero-run-down';
      else if (iy < -0.2) a = 'hero-run-up';
      if (a !== h.anim) { h.anim = a; h.t = 0; }
      if (a !== 'hero-run-side') h.flip = false;
      if (len > 0.2) { this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.2; audio.sfx('step', 0.9 + Math.random() * 0.2); } }
    }

    this.askStep(dt);
    this.spawnStep(dt);
    this.reqStep(dt);
    this.itemStep(dt);

    // the person in the room
    this.person.t += dt * 1000;
    if (this.person.lock > 0) { this.person.lock -= dt; if (this.person.lock <= 0) { this.person.anim = this.floor.anim; this.person.t = 0; } }
    if (this.say) { this.say.t -= dt; if (this.say.t <= 0) { this.say.el.remove(); this.say = null; } }

    if (!this.o.endless && !this.twist && this.data.twist) {
      this.twistT -= dt;
      if (this.twistT <= 0) this.setTwist(this.data.twist, this.data.twistLine);
    }
  }

  setTwist(twist, lineText) {
    this.twist = twist;
    audio.sfx('scratch');
    this.shake = 6;
    this.hooks.twist?.(lineText);
    for (const r of this.reqs) r.el._w = 0;
  }

  spawnStep(dt) {
    const max = this.o.endless ? Math.min(12, 4 + this.o.wave) : CFG.maxAtOnce[this.o.index];
    const alive = this.reqs.filter((r) => r.state !== 'calm' && r.state !== 'leave').length + this.warnings.length;
    for (const f of this.follow) f.t -= dt;
    for (const f of this.follow.filter((q) => q.t <= 0)) for (let i = 0; i < f.n; i++) this.warn('small');
    this.follow = this.follow.filter((q) => q.t > 0);
    if (!this.liftOpen && !(this.tutorial === 'ask' && alive)) {
      this.spawnT -= dt;
      if (this.spawnT <= 0 && alive < max) {
        const every = this.o.endless ? Math.max(0.9, 2.8 - this.o.wave * 0.22) : CFG.spawnEvery[this.o.index];
        this.spawnT = every * (0.8 + Math.random() * 0.4);
        this.warn(this.tutorial === 'ask' ? 'small' : this.pickType());
        // never leave the player waiting for a word
        if (!this.o.endless && alive === 0) this.spawnT = Math.min(this.spawnT, 1.6);
      }
    }
    for (const w of this.warnings) {
      w.t += dt;
      if (w.t >= CFG.warn) this.addReq(w.type, w.x, w.y);
    }
    this.warnings = this.warnings.filter((w) => w.t < CFG.warn);
  }

  reqStep(dt) {
    const h = this.hero;
    const slow = (this.settings.easy ? CFG.easySlow : 1) * (this.twist === 'big' ? 0.75 : 1) * (this.twist === 'gold' ? 0.8 : 1);
    let near = 0;
    for (const r of this.reqs) {
      const def = CFG.req[r.type];
      r.t += dt * 1000;
      r.cool = Math.max(0, r.cool - dt);
      const d = Math.max(1, Math.hypot(h.x - r.x, h.y - r.y));
      const ux = (h.x - r.x) / d, uy = (h.y - r.y) / d;
      if (r.state === 'pop') { if (r.t >= ANIM['request-pop'].total) { r.state = 'walk'; r.t = 0; } }
      else if (r.state === 'walk') {
        if (r.type === 'voice') {
          r.x += r.vx * def.speed * slow * dt;
          if (r.x < -70 || r.x > 710) this.drop(r);
        } else {
          let vx = ux, vy = uy;
          if (this.twist === 'bounce') {
            if (!r.vx && !r.vy) { r.vx = ux; r.vy = uy; }
            r.vx += ux * dt * 0.7; r.vy += uy * dt * 0.7;
            const n = Math.hypot(r.vx, r.vy) || 1; r.vx /= n; r.vy /= n;
            if (r.x <= CFG.walk.x0 || r.x >= CFG.walk.x1) r.vx *= -1;
            if (r.y <= CFG.walk.y0 || r.y >= CFG.walk.y1) r.vy *= -1;
            vx = r.vx; vy = r.vy;
          }
          const sp = def.speed * slow * (r.small ? 1.15 : 1) * (this.twist === 'bounce' ? 1.2 : 1);
          r.x = clampX(r.x + vx * sp * dt); r.y = clampY(r.y + vy * sp * dt);
          r.flip = vx < 0;
          if (r.type === 'urgent' && d < 190 && !r.cool) { r.state = 'tell'; r.t = 0; audio.sfx('urgent'); }
        }
      } else if (r.state === 'tell') {
        if (r.t >= def.tell * 1000) { r.state = 'dash'; r.t = 0; r.dx = ux; r.dy = uy; r.flip = ux < 0; }
      } else if (r.state === 'dash') {
        r.x = clampX(r.x + r.dx * def.dash * slow * dt); r.y = clampY(r.y + r.dy * def.dash * slow * dt);
        if (r.t >= def.dashTime * 1000) { r.state = 'walk'; r.t = 0; r.cool = 1.4; }
      } else if (r.state === 'no') {
        r.x = clampX(r.x + r.kx * dt * 3); r.y = clampY(r.y + r.ky * dt * 3);
        r.kx *= Math.max(0, 1 - dt * 3); r.ky *= Math.max(0, 1 - dt * 3);
        if (r.t >= 360) { r.state = 'dizzy'; r.t = 0; }
      } else if (r.state === 'dizzy') {
        if (r.t >= CFG.no.stun * 1000) { r.state = 'walk'; r.t = 0; r.vx = 0; r.vy = 0; }
      } else if (r.state === 'calm') {
        if (r.t >= ANIM['request-calm'].total) { r.state = 'leave'; r.t = 0; r.vx = r.x < 320 ? -1 : 1; }
      } else if (r.state === 'leave') {
        r.x += r.vx * 120 * dt;
        if (r.x < -40 || r.x > 680) r.dead = true;
      } else if (r.state === 'paper') { if (r.t >= ANIM['request-paper'].total) r.dead = true; }

      if (r.dead || r.cool > 0.3 && r.type === 'loveit') continue;
      if (['walk', 'tell', 'dash'].includes(r.state)) {
        const rad = (r.type === 'voice' ? 30 : 22) * (this.twist === 'big' ? 1.45 : 1) * (r.small ? 0.75 : 1);
        if (!h.inv && !this.buriedDone && dist(r, h) < CFG.hero.radius * (this.twist === 'tiny' ? 0.75 : 1) + rad) this.hit(r);
        if (r.type !== 'voice' && d < 130) near++;
      }
    }
    // keep them from standing on each other
    const walkers = this.reqs.filter((r) => r.state === 'walk' && r.type !== 'voice');
    for (let i = 0; i < walkers.length; i++) for (let j = i + 1; j < walkers.length; j++) {
      const a = walkers[i], b = walkers[j], d = dist(a, b);
      if (d < 46) {
        const push = (46 - d) * dt * 2, s = a.x <= b.x ? 1 : -1;
        a.x = clampX(a.x - s * push); b.x = clampX(b.x + s * push);
      }
    }
    this.reqs = this.reqs.filter((r) => !r.dead);
    if (!this.taughtNo && near >= 3) { this.taughtNo = true; this.noHint = 5; }
    if (this.noHint > 0) this.noHint -= dt;
  }

  itemStep(dt) {
    const h = this.hero;
    for (const w of this.words) w.t += dt * 1000;
    for (const w of [...this.words]) {
      if (w.t > 300 && dist(w, h) < 30) {
        this.words.splice(this.words.indexOf(w), 1);
        this.got++;
        if (h.lock <= 0) { h.anim = 'hero-got-it'; h.t = 0; h.lock = 0.25; }
        audio.sfx('word', 1 + this.got * 0.07);
        this.shake = Math.max(this.shake, 2);
        this.hooks.word?.(this.got);
      }
    }
    if (!this.o.endless) {
      if (this.chaiT > 0) {
        this.chaiT -= dt;
        if (this.chaiT <= 0) this.chai = { x: 100 + Math.random() * 440, y: 180 + Math.random() * 140, t: 0 };
      }
      if (this.chai) {
        this.chai.t += dt * 1000;
        if (this.papers > 0 && dist(this.chai, h) < 28) {
          this.papers = Math.max(0, this.papers - (this.up.has('strongchai') ? 4 : CFG.chaiOff));
          this.chai = null;
          h.anim = 'hero-chai'; h.t = 0; h.lock = 0.6;
          audio.sfx('sip');
        }
      }
      if (!this.liftOpen && this.need && this.got >= this.need) {
        this.liftOpen = true;
        audio.sfx('lift');
        this.hooks.liftOpen?.();
      }
      if (this.liftOpen) {
        this.liftT += dt * 1000;
        if (Math.abs(h.x - this.floor.lift[0]) < 40 && h.y < this.floor.lift[1] + 4) { this.left = true; this.hooks.lift?.(); }
      }
    }
  }

  // ---------- drawing ----------
  draw() {
    const c = this.ctx;
    c.imageSmoothingEnabled = false;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = INK; c.fillRect(0, 0, 640, this.view.h || 360);
    if (this.decor) return this.drawDecor();
    if (!this.floor) return;
    const h = this.hero, t = this.time * 1000;
    this.tilt = this.twist === 'spin' && this.settings.motion ? Math.sin(this.time * 0.8) * 0.07 : 0;
    if (this.tilt) { c.translate(320, 180); c.rotate(this.tilt); c.scale(1.13, 1.13); c.translate(-320, -180); }
    if (this.shake > 0.3) {
      const k = this.shake * this.settings.shake;
      c.translate(Math.round(Math.sin(this.time * 90) * k), Math.round(Math.cos(this.time * 71) * k * 0.7));
    }
    const id = this.floor.id;
    this.drawRoom(id);
    if (this.o.index >= 0 && id !== 'kitchen') drawAnim(c, 'lift-doors', this.liftT, this.floor.lift[0], 115, { frame: this.liftOpen ? Math.min(5, frameAt('lift-doors', Math.min(this.liftT, 800))) : 0 });

    if (this.askT > 0) {
      const s = this.ringRadius() / 90;
      drawAnim(c, 'ask-ring', (this.askT / CFG.ask.time) * (ANIM['ask-ring'].total - 1), h.x, h.y - 6, { scale: s });
    }

    const list = [{ y: this.floor.at[1], f: () => drawAnim(c, this.person.anim, this.person.t, this.floor.at[0], this.floor.at[1]) }];
    for (const w of this.warnings) list.push({ y: w.y, f: () => drawAnim(c, 'request-warning', w.t * 1000, w.x, w.y) });
    for (const w of this.words) list.push({ y: w.y - 4, f: () => drawAnim(c, 'word-spin', w.t, w.x, w.y) });
    if (this.chai) list.push({ y: this.chai.y, f: () => drawAnim(c, 'chai-steam', this.chai.t, this.chai.x, this.chai.y) });
    for (const r of this.reqs) list.push({ y: r.y, f: () => this.drawReq(r) });
    list.push({ y: h.y, f: () => this.drawHero() });
    list.sort((a, b) => a.y - b.y).forEach((q) => q.f());

    for (const f of this.fx) {
      if (f.text) {
        c.font = '20px "Jersey 25", monospace'; c.textAlign = 'center';
        const y = f.y - f.t / 20;
        c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(f.text, f.x, y);
        c.fillStyle = '#ff6d7f'; c.fillText(f.text, f.x, y);
      } else drawAnim(c, f.key, f.t, f.x, f.y);
    }

    if (this.twist === 'gold') { c.globalCompositeOperation = 'overlay'; c.fillStyle = 'rgba(255,196,30,.55)'; c.fillRect(-40, -40, 720, (this.view.h || 360) + 80); c.globalCompositeOperation = 'source-over'; }
    if (this.twist === 'lights_off') {
      const g = c.createRadialGradient(h.x, h.y - 30, 90, h.x, h.y - 30, 130);
      g.addColorStop(0, 'rgba(26,11,34,0)'); g.addColorStop(1, 'rgba(26,11,34,.9)');
      c.fillStyle = g; c.fillRect(-60, -60, 760, (this.view.h || 360) + 120);
    }
    if (this.flash > 0) { c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-20, -20, 680, (this.view.h || 360) + 40); }
    void t;

    // bubbles follow their owners
    for (const r of this.reqs) if (r.el.isConnected) this.place(r.el, r.x, r.y - (r.type === 'urgent' || r.type === 'loveit' ? 82 : 62) * (this.twist === 'big' ? 1.45 : 1) - (this.twist === 'hats' ? 16 : 0));
    if (this.say) this.place(this.say.el, this.floor.at[0], this.floor.at[1] - 80);
  }

  drawRoom(room) {
    const c = this.ctx, img = IMG[`room_${room}`], tall = this.view.h || 360;
    c.drawImage(img, 0, 0);
    if (tall <= 360) return;
    if (!FLOOR_PATCH[room]) return c.drawImage(img, 0, 359, 640, 1, 0, 360, 640, tall - 360);
    const [x, y, w, h] = FLOOR_PATCH[room];
    for (let dy = 360; dy < tall; dy += h) for (let dx = (x % w) - w; dx < 640; dx += w) c.drawImage(img, x, y, w, h, dx, dy, w, h);
  }

  drawHero() {
    const c = this.ctx, h = this.hero;
    const s = this.twist === 'tiny' ? 0.75 : 1;
    const alpha = h.inv && h.lock <= 0 && Math.floor(this.time * 8) % 2 ? 0.55 : 1;
    this.shadow(h.x, h.y, 17 * s);
    drawAnim(c, h.anim, h.t, h.x, h.y, { flip: h.flip, scale: s, alpha });
    if (this.papers && !['hero-buried', 'hero-hit', 'hero-chai'].includes(h.anim)) {
      const top = h.y - 74 * s;
      for (let i = 0; i < this.papers; i++) {
        const wob = Math.round(Math.sin(this.time * 6 + i * 0.7) * i * 0.35);
        c.fillStyle = INK; c.fillRect(Math.round(h.x - 15) + wob + (i % 2 ? 2 : -1), Math.round(top - i * 5) - 6, 30, 7);
        c.fillStyle = i > 4 ? '#ffd9e6' : i > 2 ? '#ffe7c4' : '#ffffff'; c.fillRect(Math.round(h.x - 14) + wob + (i % 2 ? 2 : -1), Math.round(top - i * 5) - 5, 28, 5);
        c.fillStyle = '#9a8fb0'; c.fillRect(Math.round(h.x - 10) + wob + (i % 2 ? 2 : -1), Math.round(top - i * 5) - 3, 14, 1);
      }
    }
  }

  drawReq(r) {
    const c = this.ctx, def = CFG.req[r.type];
    const s = (this.twist === 'big' ? 1.45 : 1) * (r.small ? 0.75 : 1);
    let key = def.anim, ms = r.t + r.phase;
    if (r.state === 'pop') { key = 'request-pop'; ms = r.t; }
    else if (r.state === 'tell') { key = 'urgent-tell'; ms = r.t; }
    else if (r.state === 'dash') { key = 'urgent-dash'; }
    else if (r.state === 'no') { key = 'request-no'; ms = r.t; }
    else if (r.state === 'dizzy') { key = 'request-dizzy'; ms = r.t; }
    else if (r.state === 'calm') { key = 'request-calm'; ms = r.t; }
    else if (r.state === 'leave') { key = 'tick-walk'; }
    else if (r.state === 'paper') { key = 'request-paper'; ms = r.t; }
    if (r.state !== 'leave') this.shadow(r.x, r.y, (r.type === 'voice' ? 40 : 24) * s);
    drawAnim(c, key, ms, r.x, r.y, { flip: r.type === 'voice' ? r.vx < 0 : r.flip && (r.state === 'dash' || r.state === 'leave'), scale: s });
    if (this.twist === 'hats' && !['calm', 'leave', 'paper'].includes(r.state)) {
      const y = Math.round(r.y - (r.type === 'voice' ? 52 : 54) * s);
      c.fillStyle = INK; c.fillRect(r.x - 15, y - 4, 30, 7); c.fillRect(r.x - 10, y - 24, 20, 22);
      c.fillStyle = '#4a2454'; c.fillRect(r.x - 13, y - 2, 26, 3); c.fillRect(r.x - 8, y - 22, 16, 19);
      c.fillStyle = '#ffd23f'; c.fillRect(r.x - 8, y - 8, 16, 4);
    }
  }

  shadow(x, y, rx) {
    const c = this.ctx;
    c.fillStyle = 'rgba(43,21,51,.28)';
    c.beginPath(); c.ellipse(Math.round(x), Math.round(y), rx, rx * 0.3, 0, 0, Math.PI * 2); c.fill();
  }

  drawDecor() {
    const c = this.ctx, t = this.time * 1000;
    this.drawRoom(this.decor.room);
    for (const a of this.decor.actors) {
      let x = a.x;
      if (a.from != null) x = a.from + (a.x - a.from) * (1 - (1 - Math.min(1, this.time / 1.3)) ** 2);
      drawAnim(c, a.key, t + (a.offset || 0), x, a.y, { scale: a.scale, flip: a.flip });
    }
  }
}
