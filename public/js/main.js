// The flow of a run: title, message, three floors, lift, kitchen, truth, CV. Plus overtime and friend links.
import { CFG, FLOORS, UPGRADES, TWISTS, timeText, skillFor, clip, esc, rand, shuffle } from './config.js';
import { STORIES, FLOOR_LINES, SURPRISE_JOBS, spareStory } from './stories.js';
import { World, loadArt } from './game.js';
import { aiStory, aiFloor, aiFriend } from './ai.js';
import * as audio from './audio.js';
import * as ui from './ui.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage'), canvas = $('#world'), tags = $('#tags'), layer = $('#ui'), frame = $('#frame');
const world = new World(canvas, tags, {
  lost: (m) => { run.lost += m; if (run.floorState) run.floorState.paperMinutes += m; },
  asked: () => { run.lost += CFG.ask.minutes; run.behaviour.asked++; },
  no: () => { run.behaviour.no++; },
  word: () => {},
  twist: (text) => banner(`Room change: “${esc(text)}”`, 'red', 3600),
  liftOpen: () => banner('Clue complete. Get to the lift!', 'yellow', 2600),
  lift: () => liftRide(),
  buried: () => buried(),
});

let run = null, screen = 'loading', back = null, paused = false, overlayShown = null;
let timers = [];
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

// ---------- settings ----------
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(`josc.${k}`)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(`josc.${k}`, JSON.stringify(v)); } catch { /* private mode */ } } };
const prefs = { music: 0.6, sounds: 0.8, voices: true, muted: false, shake: 0.7, flash: true, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, easy: false, ...store.get('prefs', {}) };
function applyPrefs() {
  Object.assign(audio.settings, { music: prefs.music, sounds: prefs.sounds, voices: prefs.voices, muted: prefs.muted });
  audio.apply();
  Object.assign(world.settings, { shake: prefs.shake, flash: prefs.flash, motion: prefs.motion, easy: prefs.easy });
  document.body.classList.toggle('calm', !prefs.motion);
  store.set('prefs', prefs);
}

// ---------- layout ----------
let portrait = false, fit = 1, stageH = 540;
const TALL = ['chat', 'dare', 'result']; // these phone screens need the full 844px
const touch = matchMedia('(pointer: coarse)');
function layout() {
  const w = innerWidth, h = innerHeight;
  document.body.classList.toggle('touch', touch.matches);
  portrait = h > w * 1.05;
  // upright phones get a stage with the screen's own shape, so there are no bars
  const W = portrait ? 390 : 960, H = portrait ? Math.max(TALL.includes(screen) ? 844 : 640, Math.round(390 * h / w)) : 540;
  stageH = H;
  fit = Math.min(w / W, h / H);
  document.body.classList.toggle('portrait', portrait);
  stage.style.width = `${W}px`; stage.style.height = `${H}px`;
  stage.style.transform = `translate(-50%, -50%) scale(${fit})`;
  world.view.width = W;
}
addEventListener('resize', layout);

function camera() {
  // upright, playing: a header holds the HUD, and the floor (down to y 346) stays above the touch controls
  // upright, title street: the art sits between the logo and the buttons
  const play = portrait && world.floor, street = portrait && world.decor?.room === 'title';
  const k = !portrait ? 1.5 : play ? (stageH - 332) / 346 : street ? Math.min((stageH - 400) / 340, 390 / 470) : Math.max(1.5, (stageH - 210) / 346);
  const top = play ? 122 : street ? Math.round(250 - 8 * k) : 0;
  const tall = portrait ? Math.ceil((stageH - top) / k) : 360;
  if (canvas.height !== tall) canvas.height = tall;
  canvas.style.width = `${640 * k}px`; canvas.style.height = `${tall * k}px`;
  canvas.style.top = tags.style.top = top ? `${top}px` : '';
  frame.style.background = street ? '#4a2168' : ''; // the title art's sky, continued upwards
  Object.assign(world.view, { scale: k, h: tall });
  if (!portrait) { world.view.camX = 0; canvas.style.left = '0px'; return; }
  const seen = 390 / k;
  const focus = world.floor && world.hero ? (screen === 'kitchen' || screen === 'reveal' ? 320 : world.hero.x) : street ? 365 : 320;
  const cam = Math.max(0, Math.min(640 - seen, focus - seen / 2));
  world.view.camX = cam;
  canvas.style.left = `${-cam * k}px`;
}

// ---------- showing screens ----------
function show(name, html) {
  screen = name;
  layer.innerHTML = html;
  stage.dataset.screen = name;
  layout();
  const first = layer.querySelector('.btn.go, input, textarea');
  if (first && !portrait && matchMedia('(pointer: fine)').matches) first.focus({ preventScroll: true });
}

function banner(html, cls, ms) {
  const el = layer.querySelector('#banner');
  if (!el) return;
  el.innerHTML = `<div class="banner ${cls}">${html}</div>`;
  later(() => { el.innerHTML = ''; }, ms);
}

async function doors(mid) {
  const d = $('#doors');
  d.classList.add('shut');
  await new Promise((r) => setTimeout(r, 270));
  mid();
  d.classList.remove('shut');
}

function decor(kind) {
  if (kind === 'title') world.scene('title', [
    { key: 'urgent-walk', from: -300, x: 62, y: 346 }, { key: 'small-walk', from: -220, x: 142, y: 352, offset: 120 },
    { key: 'small-walk', from: -140, x: 222, y: 348 }, { key: 'hero-run-side', from: -60, x: 300, y: 344 },
  ]);
  else if (kind === 'cafe') world.scene('cafe', [{ key: 'client-talk', x: 490, y: 176 }, { key: 'small-walk', x: 150, y: 290 }, { key: 'loveit-hop', x: 520, y: 300 }]);
  else if (kind === 'none') world.scene('title');
  world.time = 0;
}

function toTitle() {
  clearTimers();
  run = null; paused = false; world.tilt = 0;
  if (location.hash) history.replaceState(null, '', location.pathname);
  decor('title');
  audio.music('title');
  show('title', ui.title(prefs.muted));
}

// ---------- starting a run ----------
function newRun(mode, job) {
  clearTimers();
  paused = false; releaseInput(); // a restart can come from the pause menu
  run = { mode, job, hash: location.hash, story: null, index: 0, lost: 0, upgrades: [], behaviour: { asked: 0, no: 0, yes: 0 }, data: [], wrong: [], floorState: null, papers: 0 };
  return run;
}

function spareFloor(i) {
  const l = FLOOR_LINES[FLOORS[i].who], twist = rand(TWISTS);
  return { opening: rand(l.openings), changes: shuffle(l.changes).slice(0, 8), twist, twistLine: l.lines[twist] };
}

// ask the AI for a floor early; ready-made lines cover until (or unless) it answers
function prepareFloor(i) {
  const r = run;
  r.data[i] = spareFloor(i);
  const b = r.behaviour;
  const how = i === 0 ? 'just arrived' : `asked ${b.asked} times, said No ${b.no} times, took ${b.yes} papers`;
  aiFloor(FLOORS[i].who, r.job, how).then((d) => { if (d && run === r) Object.assign(r.data[i], d); });
}

function startStory(job) {
  const r = newRun('story', job);
  show('chat', ui.chat(`${job.charAt(0).toUpperCase()}${job.slice(1)} is done. Files attached!`));
  chat(r, aiStory(job).then((s) => s || spareStory(job)));
  prepareFloor(0);
}

function startFriend(data) {
  const story = { job: 'a small favour', truth: data.t, decoys: data.d, hints: data.h, client: data.c, boss: data.b, mil: data.m };
  const r = newRun('friend', 'a small favour for a friend');
  show('chat', ui.chat('Sure, what do you need?'));
  chat(r, Promise.resolve(story));
  prepareFloor(0);
}

function chat(r, storyPromise) {
  world.scene('title');
  audio.music('title');
  const add = (html) => { const m = $('#msgs'); if (m && run === r) { m.querySelector('.typing')?.remove(); m.insertAdjacentHTML('beforeend', html); audio.sfx('click', 1.4); } };
  r.go = false;
  later(() => add(ui.msg('LOVE IT!!')), 500);
  later(() => { add(ui.msg('Just one small change :)', 'yellow-msg')); audio.voice('client'); }, 1100);
  later(() => { if (!r.story) add(ui.typing()); }, 1500);
  const started = performance.now();
  storyPromise.then((s) => {
    if (run !== r) return;
    later(() => {
      r.story = s;
      add(ui.msg(`Can we make it ${s.client.charAt(0).toLowerCase()}${s.client.slice(1).replace(/[.?!]+$/, '')}?`));
      if (r.go) later(() => startFloor(0), 900);
    }, Math.max(0, 2000 - (performance.now() - started)));
  });
}

// ---------- floors ----------
function startFloor(i, papers = run.papers) {
  clearTimers();
  paused = false;
  run.index = i;
  run.floorState = { papers, paperMinutes: 0 };
  const f = FLOORS[i], hintText = run.story.hints[i];
  world.start({ floor: f, index: i, upgrades: run.upgrades, data: run.data[i], need: hintText.split(' ').length, papers, tutorial: i === 0 && !store.get('taught', false) });
  show('floor', ui.hud({ tag: i + 1, name: f.name }));
  bindHud();
  audio.music('floors');
  banner(`<b>Floor ${i + 1}: ${['the café', 'the startup office', 'the wedding hall'][i]}</b>`, 'yellow big', 1700);
  later(() => { world.speak(run.data[i].opening, 3.2); audio.voice(f.who); }, 500);
}

function liftRide() {
  const r = run, next = r.index + 1;
  r.papers = Math.max(0, world.papers - CFG.liftOff);
  r.behaviour.yes += world.paperTime / CFG.paperMinutes;
  store.set('taught', true);
  if (next < 3) prepareFloor(next);
  const open = UPGRADES.map((u) => u.id).filter((id) => !r.upgrades.includes(id));
  const b = r.behaviour;
  const extra = b.no >= 3 ? `They heard you said No ${b.no} times. Urgent ones are coming.` : b.yes >= 4 ? 'You have been saying yes a lot. They have ideas.' : b.asked >= 4 ? 'They heard you ask questions. Brave.' : 'Word travels fast in this building.';
  const quote = next === 1 ? r.story.boss : next === 2 ? r.story.mil : 'Sit. Chai first.';
  doors(() => {
    world.scene('title');
    show('lift', ui.lift({ next, quote, extra, cards: next < 3 ? shuffle(open).slice(0, 2) : [], clue: r.story.hints[r.index] }));
  });
}

function takeCard(id) {
  if (run.mode === 'overtime') { if (id) run.upgrades.push(id); return nextWave(); }
  if (screen !== 'lift') return;
  if (id) run.upgrades.push(id);
  const next = run.index + 1;
  screen = 'moving';
  doors(() => (next < 3 ? startFloor(next) : kitchen()));
}

function buried() {
  if (!run) return;
  if (run.mode === 'overtime') return overtimeEnd();
  overlayShown = 'buried';
  show('buried', ui.buried(world.need - world.got));
}

function retry() {
  // costs 2 hours, and that floor's papers are forgiven
  run.lost += CFG.retryMinutes - (run.floorState?.paperMinutes || 0);
  startFloor(run.index, 0);
}

// ---------- kitchen and truth ----------
function kitchen() {
  clearTimers();
  run.index = 3;
  run.answers = shuffle([run.story.truth, ...run.story.decoys]);
  run.wrong = [];
  world.scene('kitchen', [{ key: 'hero-idle', x: 240, y: 262 }, { key: 'grandma-chai', x: 402, y: 262 }]);
  audio.music('kitchen');
  drawKitchen('Sit. Chai first. So, what did I ask for?');
  audio.voice('grandma');
}

function drawKitchen(say) {
  show('kitchen', ui.kitchen({ hints: run.story.hints, answers: run.answers, wrong: run.wrong, say }));
  $('#lost').textContent = `Lost ${timeText(run.lost)}`;
}

function answer(a) {
  if (a !== run.story.truth) {
    run.wrong.push(a);
    run.lost += CFG.wrongMinutes;
    audio.sfx('wrong');
    const granny = world.decor.actors[1]; // held, so a late timer can't miss after the scene changes
    granny.key = 'grandma-tut';
    world.time = 0;
    later(() => { granny.key = 'grandma-chai'; }, 900);
    const who = a.replace(/^an? /i, '').split(' ').slice(0, 2).join(' ').toLowerCase();
    return drawKitchen(`${who.charAt(0).toUpperCase()}${who.slice(1)}? No, child. Not me.`);
  }
  audio.music(null);
  audio.sfx('six');
  world.scene('kitchen', [{ key: 'hero-win', x: 240, y: 262 }, { key: 'grandma-yes', x: 402, y: 262 }, { key: 'clock-six', x: 320, y: 300 }]);
  world.time = 0;
  show('reveal', ui.reveal(run.story.truth));
}

const QUOTES = ['Fast, cheerful, and only cried once.', 'Said “sure!” in a very brave voice.', 'Would ruin their evening again.', 'Understood us eventually. Eventually.'];
function result() {
  run.quote ||= run.behaviour.no > 4 ? 'Says “No” beautifully. Too beautifully.' : rand(QUOTES);
  run.index = 4;
  world.scene('title');
  audio.music('title');
  const s = run.story;
  show('result', ui.result({ asked: s.client, wanted: s.truth, lost: run.lost, skill: skillFor(run.lost), quote: run.quote }));
}

// ---------- overtime ----------
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function startOvertime() {
  const r = newRun('overtime', 'overtime');
  Object.assign(r, { wave: 1, clock: 0, waveClock: 0, best: store.get('best', 0) });
  const changes = shuffle(Object.values(FLOOR_LINES).flatMap((l) => l.changes));
  r.data[0] = { opening: 'Quick question!', changes, twist: null };
  r.floor = FLOORS[1];
  world.start({ floor: r.floor, index: 0, endless: true, wave: 1, data: r.data[0], upgrades: r.upgrades, papers: 0 });
  overtimeHud();
  audio.music('overtime');
}

function overtimeHud() {
  show('floor', ui.hud({ tag: 'Overtime', name: `Wave ${run.wave}`, red: true, endless: true }));
  bindHud();
}

function nextWave() {
  run.wave++;
  run.waveClock = 0;
  world.o.wave = run.wave;
  world.up = new Set(run.upgrades);
  paused = false;
  overtimeHud();
  if ((run.wave - 1) % CFG.overtime.twistEvery === 0) {
    const t = rand(TWISTS);
    world.setTwist(t, FLOOR_LINES.boss.lines[t]);
    banner(`Room change: “${esc(FLOOR_LINES.boss.lines[t])}”`, 'red', 3000);
  }
}

function overtimeEnd() {
  const r = run, best = r.clock > r.best;
  if (best) store.set('best', r.clock);
  r.result = mmss(r.clock);
  show('overtimeover', ui.overtimeOver({ time: r.result, best, line: `${r.wave} wave${r.wave === 1 ? '' : 's'}. ${r.behaviour.asked} small changes asked about. 0 finished.` }));
}

// ---------- friend links ----------
const enc = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function dec(s) {
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    const t = clip(o.t, 80), d = o.d.map((x) => clip(x, 90)), h = o.h.map((x) => clip(x, 60)), c = clip(o.c, 140), b = clip(o.b, 140), m = clip(o.m, 140);
    if (!t || !c || !b || !m || d.length !== 2 || !d.every(Boolean) || h.length !== 3 || !h.every((x, i) => Math.abs(x.split(' ').length - CFG.words[i]) <= 1)) return null;
    return { t, d, h, c, b, m };
  } catch { return null; }
}

// ready-made misunderstanding of a friend's request, used when the AI cannot answer
function spareRuin(t) {
  const thing = t.replace(/[.?!]+$/, '').toLowerCase();
  const pick = (a) => rand(a);
  const other = shuffle(STORIES).slice(0, 2).map((s) => s.truth);
  return {
    truth: t, decoys: other,
    hints: ['It sounds very simple', 'You can do it today', pick(['Your friend asked exactly this once', 'Only one friend would ask this'])],
    mil: pick([`A family function about “${thing}”, with flowers`, `“${thing}”, but invite all the cousins`]),
    boss: pick([`Scale “${thing}” across all verticals by Friday`, `An agile roadmap to disrupt “${thing}”`]),
    client: pick([`a 3D hologram of “${thing}” that sings`, `an app that does “${thing}” on the blockchain`]),
  };
}

let dareState = { text: 'Feed my cat on Saturday', out: null, busy: false, uses: 0 };
const drawDare = () => show('dare', ui.dare({ ...dareState, left: Math.max(0, 3 - dareState.uses) }));

async function ruin() {
  const box = $('#ask');
  const text = clip(box?.value ?? dareState.text, 80);
  if (!text) {
    $('#dare-err').textContent = 'Type something, or roll the dice.';
    box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    return;
  }
  if (dareState.busy) return;
  const mine = dareState, useAi = mine.uses < 3; // three AI tries per form, then ready-made ones
  Object.assign(mine, { text, out: null, busy: true, uses: mine.uses + 1 });
  drawDare();
  const out = (useAi && await aiFriend(text)) || spareRuin(text);
  if (dareState !== mine) return; // the words were edited, or the form was reopened
  mine.busy = false;
  mine.out = out;
  if (screen === 'dare') drawDare();
}

const link = () => { const o = dareState.out; return `${location.origin}${location.pathname}#f=${enc({ t: o.truth, d: o.decoys, h: o.hints, c: o.client, b: o.boss, m: o.mil })}`; };

async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const span = button.querySelector('span');
    span.dataset.label ||= span.textContent;
    clearTimeout(span.reset);
    span.textContent = 'Copied!';
    span.reset = later(() => { span.textContent = span.dataset.label; }, 2000);
  } catch {
    layer.querySelector('.copy-panel')?.remove();
    layer.querySelector('.screen').insertAdjacentHTML('beforeend', ui.copyPanel(text));
    layer.querySelector('.copybox').select();
  }
}

// ---------- pause and menus ----------
function pause() {
  if (!run || paused || (screen !== 'floor' && screen !== 'kitchen')) return;
  paused = true;
  back = { screen, html: layer.innerHTML };
  releaseInput();
  audio.hum(false);
  drawPause();
}
const drawPause = () => show('pause', ui.pause(run.mode === 'overtime', run.index < 3));

function resume() {
  if (back.screen === 'kitchen') { paused = false; drawKitchen('Take your time, child.'); return; }
  restoreFloor();
  let n = 3;
  const tick = () => {
    const el = layer.querySelector('#banner');
    if (!n) { el.innerHTML = ''; paused = false; return; }
    el.innerHTML = `<div class="count">${n--}</div>`;
    later(tick, 500);
  };
  tick();
}

function restoreFloor() {
  if (run.mode === 'overtime') overtimeHud();
  else { show('floor', ui.hud({ tag: run.index + 1, name: FLOORS[run.index].name })); bindHud(); }
}

// menus opened from the title or the pause screen return where they came from
let menuFrom = 'title', friendData = null;
function openMenu(name) {
  menuFrom = screen;
  show(name, name === 'howto' ? ui.howto() : ui.settings(prefs));
  if (name === 'settings') bindSettings();
}
function menuBack() {
  if (screen === 'dare') return run?.story ? result() : toTitle();
  if (menuFrom === 'pause') return drawPause();
  if (menuFrom === 'friend') return showFriend();
  toTitle();
}
function showFriend() { show('friend', ui.friend(friendData.c)); }

function bindSettings() {
  for (const id of ['music', 'sounds', 'shake']) $(`#${id}`).addEventListener('input', (e) => { prefs[id] = e.target.value / 100; $(`#${id}-v`).textContent = `${e.target.value}%`; applyPrefs(); if (id === 'sounds') audio.sfx('click'); });
  $('#voices').addEventListener('change', (e) => { prefs.voices = e.target.checked; applyPrefs(); });
  $('#flash').addEventListener('change', (e) => { prefs.flash = !e.target.checked; applyPrefs(); });
  $('#motion').addEventListener('change', (e) => { prefs.motion = !e.target.checked; applyPrefs(); });
  $('#easy').addEventListener('change', (e) => { prefs.easy = e.target.checked; applyPrefs(); });
}

function toggleMute() {
  prefs.muted = !prefs.muted;
  applyPrefs();
  if (screen === 'title') show('title', ui.title(prefs.muted));
}

const actions = {
  title: toTitle,
  setup: () => { clearTimers(); world.scene('title'); show('setup', ui.setup(run?.mode === 'story' ? run.job : 'a website for a bakery')); },
  chip: (v) => { $('#job').value = v; $('#job-err').textContent = ''; },
  surprise: () => { $('#job').value = rand(SURPRISE_JOBS.filter((j) => j !== $('#job').value)); $('#job-err').textContent = ''; },
  startjob: () => {
    const box = $('#job'), job = clip(box.value, 80);
    if (job) return startStory(job);
    box.value = '';
    box.setAttribute('aria-invalid', 'true');
    $('#job-err').textContent = 'Type something, or roll the dice.';
    box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
  },
  reload: () => location.reload(),
  closecopy: () => layer.querySelector('.copy-panel')?.remove(),
  go: () => { if (run.story) return startFloor(0); run.go = true; layer.querySelectorAll('.btn').forEach((b) => b.classList.add('off')); },
  card: takeCard,
  answer,
  result,
  retry,
  none: () => {},
  no: () => { if (!paused) world.sayNo(); },
  pause,
  resume,
  restart: () => { if (run.mode === 'overtime') return startOvertime(); if (run.index >= 3) { paused = false; return kitchen(); } retry(); },
  quit: () => show('quit', ui.quit(run.mode === 'overtime' ? 'Your time so far won’t be saved.' : run.index < 3 ? `You found ${world.got} of ${world.need} words. A run isn’t saved.` : 'You are one answer away. A run isn’t saved.')),
  stay: () => drawPause(),
  howto: () => openMenu('howto'),
  settings: () => openMenu('settings'),
  back: menuBack,
  mute: toggleMute,
  overtime: startOvertime,
  dare: () => { clearTimers(); world.scene('title'); dareState = { text: 'Feed my cat on Saturday', out: null, busy: false, uses: 0 }; drawDare(); },
  ruin,
  copylink: (v, b) => copy(link(), b),
  copycv: (v, b) => copy(`My new CV\nThey asked for: ${run.story.client}\nThey wanted: ${run.story.truth}\nTime lost: ${timeText(run.lost)}\nSkill: ${skillFor(run.lost)}\nBeat that: ${location.origin}${location.pathname}`, b),
  copytime: (v, b) => copy(`I lasted ${run.result} in Overtime. 0 small changes finished.\n${location.origin}${location.pathname}`, b),
  friendgo: () => startFriend(friendData),
};

// ---------- input ----------
const held = new Set();
let pad = { x: 0, y: 0 }, askPointer = false, askKey = false;
function releaseInput() { held.clear(); pad = { x: 0, y: 0 }; askPointer = askKey = false; world.input.ask = false; }

layer.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.classList.contains('off')) return;
  audio.unlock();
  if (b.dataset.a !== 'no') audio.sfx('click');
  actions[b.dataset.a]?.(b.dataset.v, b);
});
layer.addEventListener('input', (e) => {
  if (e.target.id === 'job') { e.target.removeAttribute('aria-invalid'); $('#job-err').textContent = ''; }
  if (e.target.id !== 'ask') return;
  if (dareState.out || dareState.busy) {
    // the preview and its link belong to the old words; a new object also drops an answer still on its way
    dareState = { ...dareState, out: null, busy: false };
    layer.querySelector('.hears')?.remove();
    $('#go-row').innerHTML = ui.ruinButton(false);
  }
  dareState.text = e.target.value;
  $('#count').textContent = e.target.value.length;
});
// HUD buttons never take focus, so Space stays "Ask"
layer.addEventListener('mousedown', (e) => { if (screen === 'floor' && e.target.closest('button')) e.preventDefault(); });

const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  audio.unlock();
  const typingNow = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
  if (screen === 'floor') {
    if (DIRS[e.code]) { held.add(e.code); e.preventDefault(); return; }
    // a button reached with Tab keeps Space for itself; on the Ask button, Space still means Ask
    if (e.code === 'Space' && (e.target.tagName !== 'BUTTON' || e.target.classList.contains('b-ask'))) { askKey = true; e.preventDefault(); return; }
    if (e.code === 'KeyN') { if (!e.repeat && !paused) world.sayNo(); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); pause(); return; }
  }
  if (e.repeat) return;
  if (e.code === 'KeyP' && screen === 'kitchen') return pause();
  if (e.code === 'Escape' && screen === 'kitchen') return pause();
  if (e.code === 'KeyM' && !typingNow) return toggleMute();
  if (typingNow && !['Enter', 'Escape'].includes(e.code)) return;
  // a focused button handles Enter and Space itself
  if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
  const code = e.code === 'NumpadEnter' ? 'Enter' : e.code.replace('Numpad', 'Digit');
  const b = layer.querySelector(`[data-key="${code}"]`);
  if (b) { e.preventDefault(); b.click(); }
});
addEventListener('keyup', (e) => { held.delete(e.code); if (e.code === 'Space') askKey = false; });
addEventListener('blur', releaseInput);
addEventListener('pointerdown', () => audio.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pauseAll(true); } else audio.pauseAll(false); });

function bindHud() {
  const ask = layer.querySelector('.b-ask'), padEl = layer.querySelector('#pad'), knob = layer.querySelector('#knob');
  const stop = () => { askPointer = false; };
  ask.addEventListener('pointerdown', (e) => { e.preventDefault(); askPointer = true; ask.setPointerCapture(e.pointerId); });
  ask.addEventListener('pointerup', stop); ask.addEventListener('pointercancel', stop);
  layer.querySelector('.b-no').addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { e.preventDefault(); if (!paused) world.sayNo(); } });
  const move = (e) => {
    const r = padEl.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.32), y = (e.clientY - r.top - r.height / 2) / (r.height * 0.32);
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    pad = d < 0.2 ? { x: 0, y: 0 } : { x, y };
    knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  };
  const end = () => { pad = { x: 0, y: 0 }; knob.style.transform = ''; };
  padEl.addEventListener('pointerdown', (e) => { padEl.setPointerCapture(e.pointerId); move(e); });
  padEl.addEventListener('pointermove', (e) => { if (padEl.hasPointerCapture(e.pointerId)) move(e); });
  padEl.addEventListener('pointerup', end); padEl.addEventListener('pointercancel', end);
}

// ---------- the loop ----------
function hudTick() {
  if (screen !== 'floor' || !run) return;
  const over = run.mode === 'overtime';
  ui.updateHud(layer, {
    papers: world.papers, noCd: world.noCd,
    ...(over ? { wave: run.wave, time: mmss(run.clock), best: mmss(Math.max(run.best, run.clock)) } : { hint: run.story.hints[run.index], got: world.got, lost: run.lost }),
  });
  const want = world.tutorial === 'ask' && world.reqs.length ? 'ask' : world.noHint > 0 ? 'no' : '';
  const el = layer.querySelector('#upg');
  if (el && el._k !== want) {
    el._k = want;
    const tap = portrait || touch.matches;
    el.innerHTML = want === 'ask' ? ui.hint(tap ? 'Hold <b>Ask</b> to find out what it means' : 'Hold <kbd>Space</kbd> to ask what it means') : want === 'no' ? ui.hint(tap ? 'Too close? Tap <b>No</b>' : 'Too close? Press <kbd>N</kbd> to say no') : '';
  }
}

function tick(dt) {
  const playing = screen === 'floor' && !paused;
  if (playing) {
    let x = pad.x, y = pad.y;
    for (const k of held) { x += DIRS[k][0]; y += DIRS[k][1]; }
    world.input.x = Math.max(-1, Math.min(1, x));
    world.input.y = Math.max(-1, Math.min(1, y));
    world.input.ask = askKey || askPointer;
    world.update(dt);
    if (run?.mode === 'overtime' && !world.buriedDone) {
      run.clock += dt; run.waveClock += dt;
      if (run.waveClock >= CFG.overtime.wave) {
        paused = true;
        releaseInput();
        const open = UPGRADES.map((u) => u.id).filter((id) => !run.upgrades.includes(id) && !['brief', 'halfup', 'strongchai'].includes(id));
        if (open.length) show('cards', ui.pickCards(run.wave, shuffle(open).slice(0, 2)));
        else nextWave();
      }
    }
    hudTick();
  } else if (!world.active) world.time += dt;
}

let last = performance.now();
function loop(now) {
  tick(Math.min(0.05, (now - last) / 1000));
  last = now;
  camera();
  world.draw();
  requestAnimationFrame(loop);
}

// ---------- boot ----------
async function boot() {
  layout();
  applyPrefs();
  show('loading', ui.loading(0));
  let failed = false;
  // a blocked or slow font falls back instead of holding the game
  const font = (f) => Promise.race([document.fonts.load(f), new Promise((done) => setTimeout(done, 3000))]).catch(() => {});
  try {
    await Promise.all([loadArt((p) => { if (!failed) show('loading', ui.loading(p)); }), font('24px "Jersey 25"'), font('48px "Jersey 10"')]);
  } catch {
    failed = true; // other pictures keep arriving and must not paint over this
    show('loading', ui.failed());
    return;
  }
  requestAnimationFrame((t) => { last = t; requestAnimationFrame(loop); });
  route();
}

function route() {
  const m = location.hash.match(/^#f=(.*)$/);
  if (!m) return toTitle();
  friendData = dec(m[1]);
  world.scene('title');
  if (friendData) showFriend(); else show('broken', ui.broken());
}
// a run isn't saved, so ask before the browser throws one away
const running = () => run && run.index < 4 && !['chat', 'overtimeover'].includes(screen);
addEventListener('beforeunload', (e) => { if (running()) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('hashchange', () => {
  if (running() && location.hash !== run.hash) {
    releaseInput();
    if (!confirm('Leave this run? It isn’t saved.')) return history.pushState(null, '', location.pathname + run.hash);
    clearTimers(); run = null; paused = false;
  }
  route();
});

// for playtests: state in the console, and stepping the game without waiting for frames
window.__game = { world, tick, get run() { return run; }, get screen() { return screen; } };
boot();
