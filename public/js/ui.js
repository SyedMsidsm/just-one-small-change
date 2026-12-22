// Every screen as HTML. main.js decides which one is showing and what the buttons do.
import { esc, timeText, UPGRADES, FLOORS } from './config.js';

const ICONS = { ask: '..####...|.##..##..|.....##..|....##...|...##....|...##....|.........|...##....|...##....', no: '##.....##|###...###|.###.###.|..#####..|...###...|..#####..|.###.###.|###...###|##.....##', gear: '...###...|.#.###.#.|..#####..|###...###|###...###|###...###|..#####..|.#.###.#.|...###...', pause: '.........|.###.###.|.###.###.|.###.###.|.###.###.|.###.###.|.###.###.|.###.###.|.........', sound: '....#....|...##..#.|..###...#|#####.#.#|#####.#.#|#####.#.#|..###...#|...##..#.|....#....', home: '....#....|...###...|..#####..|.#######.|#########|.#######.|.##...##.|.##...##.|.##...##.', again: '..#####.#|.##...###|##...####|##.......|##.......|##.....##|##.....##|.##...##.|..#####..', link: '.........|.####....|##..##...|##..#####|##..##.##|#####..##|...##..##|....####.|.........', copy: '######...|#....#...|#.######.|#.#....#.|#.#....#.|###....#.|..#....#.|..######.|.........', up: '....#....|...###...|..#####..|.#######.|...###...|...###...|...###...|...###...|.........', back: '....#....|...##....|..#######|.########|..#######|...##....|....#....|.........|.........', play: '.##......|.####....|.######..|.########|.########|.######..|.####....|.##......|.........', clock: '..#####..|.#.....#.|#...#...#|#...#...#|#...###.#|#.......#|#.......#|.#.....#.|..#####..', paper: '######...|#....##..|#.##.###.|#......#.|#.####.#.|#......#.|#.####.#.|#......#.|########.', pen: '.......#.|......###|.....###.|....###..|...###...|..###....|.###.....|.##......|#........', check: '........#|.......##|......##.|#....##..|##..##...|.####....|..##.....|.........|.........', star: '....#....|....#....|...###...|#########|.#######.|..#####..|..#####..|.##...##.|.#.....#.', send: '##.......|.####....|..#####..|...######|...######|..#####..|.####....|##.......|.........', dice: '#########|#.......#|#.#...#.#|#.......#|#...#...#|#.......#|#.#...#.#|#.......#|#########' };

export const icon = (n, s = 2.5) => {
  let d = '';
  ICONS[n].split('|').forEach((r, y) => { for (const m of r.matchAll(/#+/g)) d += `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`; });
  return `<svg aria-hidden="true" width="${9 * s}" height="${9 * s}" viewBox="0 0 9 9" shape-rendering="crispEdges"><path fill="currentColor" d="${d}"/></svg>`;
};

export const btn = (label, { a, k = 'plain', ic, key, hint, cls = '', lab, v } = {}) =>
  `<button type="button" class="btn ${k} ${cls}" data-a="${a}"${v != null ? ` data-v="${esc(v)}"` : ''}${key ? ` data-key="${key}"` : ''}${lab ? ` aria-label="${lab}"` : ''}>${ic ? icon(ic) : ''}${label ? `<span>${label}</span>` : ''}${hint ? `<kbd>${hint}</kbd>` : ''}</button>`;
const ib = (ic, lab, a, key) => btn('', { a, ic, lab, key, cls: 'ib' });

const SIZE = { client: [216, 320], boss: [216, 308], mil: [220, 324], grandma: [204, 316], hero: [176, 316], hero_tired: [192, 316], small: [376, 232], small2: [376, 232], urgent: [376, 328], chai: [112, 148], lift_open: [288, 340], pile4: [180, 120], fx_no: [784, 488] };
const pic = (n, k) => `<img class="pic" alt="" src="/assets/${n}.png" width="${Math.round((SIZE[n][0] / 8) * k)}" height="${Math.round((SIZE[n][1] / 8) * k)}">`;

export const loading = (p = 0) => `<div class="screen center plum"><div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div><h1 class="h">Opening the café</h1></div>`;
export const failed = () => `<div class="screen center plum"><h1 class="h">Couldn’t open the café.</h1>${btn('Try again', { a: 'reload', k: 'go', ic: 'again', key: 'Enter', hint: 'Enter' })}</div>`;
export const ruinButton = (busy) => btn(busy ? 'Ruining it…' : 'Make it confusing', { a: 'ruin', k: 'go', ic: 'dice', key: 'Enter', hint: 'Enter' });
export const copyPanel = (text) => `<div class="panel copy-panel"><b>Select all and copy</b><textarea class="copybox" readonly>${esc(text)}</textarea>${btn('Done', { a: 'closecopy', k: 'go', ic: 'check' })}</div>`;

export const title = (muted) => `<div class="screen title">
  <div class="title-main">
    <h1 class="logo"><span>Just one</span><span>small change</span></h1>
    <p class="chip dark">It’s 5:59 PM. You were about to go home.</p>
    ${btn('Start work', { a: 'setup', k: 'go', ic: 'play', key: 'Enter', hint: 'Enter', cls: 'big' })}
    <div class="row">${btn('Overtime', { a: 'overtime', ic: 'clock', key: 'KeyO' })}${btn('Send a small request', { a: 'dare', ic: 'send' })}</div>
  </div>
  <div class="corner">${ib('sound', muted ? 'Sound is off. Turn on' : 'Sound is on. Turn off', 'mute')}${ib('gear', 'Settings', 'settings')}${ib('ask', 'How to play', 'howto')}</div>
</div>`;

export const setup = (job) => `<div class="screen center shade"><div class="panel setup">
  <h1 class="h">What are you making today?</h1>
  <label>Type any job<input id="job" type="text" maxlength="80" value="${esc(job)}" autocomplete="off" aria-describedby="job-err"></label>
  <div id="job-err" class="err" role="alert"></div>
  <div class="row wrap">${['a logo', 'a wedding video', 'an app for dogs'].map((t) => btn(t, { a: 'chip', v: t, cls: 'small' })).join('')}${btn('Surprise me', { a: 'surprise', ic: 'dice', k: 'ask', cls: 'small' })}</div>
  <div class="row between">${btn('Back', { a: 'title', ic: 'back', key: 'Escape', hint: 'Esc' })}${btn('Start the job', { a: 'startjob', k: 'go', ic: 'play', key: 'Enter', hint: 'Enter' })}</div>
  <p class="note">The AI writes today’s story from this, so don’t type anything private.</p>
</div></div>`;

export const msg = (t, cls = '') => `<div class="msg ${cls}">${esc(t)}</div>`;
export const typing = () => '<div class="msg typing" aria-label="typing"><i></i><i></i><i></i></div>';

export const chat = (opener) => `<div class="screen chat coral">
  <div class="panel phone"><div class="phone-top"><span class="face">${pic('client', 2)}</span><b>Client</b><span class="yellow">5:59 PM</span></div><div class="msgs" id="msgs">${opener ? msg(opener, 'me') : ''}</div></div>
  <div class="chat-side"><h1 class="clock-big">5:59</h1><p>The clock won’t move until someone is happy.</p>${pic('client', 5)}</div>
  <div class="row between chat-foot">${btn('Go ask him', { a: 'go', k: 'go', ic: 'up', key: 'Enter', hint: 'Enter' })}${btn('Skip', { a: 'go', key: 'KeyS', hint: 'S' })}</div>
</div>`;

const how = (p, t, d, key, cls) => `<div class="panel how"><div class="how-pic ${cls}">${p}</div><div class="how-text"><b>${t}${key ? `<kbd>${key}</kbd>` : ''}</b><p>${d}</p></div></div>`;
export const howto = () => `<div class="screen howto rose">
  <h1 class="h">Find out what they really want</h1>
  <div class="hows">${how(pic('hero', 3) + pic('small', 3), 'Ask', 'Hold it. Requests in the ring calm down and drop a word.', 'Hold Space', 'teal')}${how(pic('fx_no', 1.25) + pic('urgent', 3), 'Say no', 'Pushes everyone back. Two of them follow up later.', 'N', 'yellow')}${how(pic('hero_tired', 3) + pic('pile4', 3), 'Don’t touch', 'Touching one means you said yes. More papers, slower you.', '', 'pink')}</div>
  <div class="row between wrap"><p><span class="keys"><kbd>W A S D</kbd> or arrows to walk. </span>${pic('chai', 2)} Chai removes 2 papers.</p>${btn('Got it', { a: 'back', k: 'go', ic: 'check', key: 'Enter', hint: 'Enter' })}</div>
</div>`;

const words = (hint, got) => hint.split(' ').map((w, i) => (i < got ? `<span class="got">${esc(w)}</span>` : '<span class="miss" aria-label="missing word">?</span>')).join('');
const papersBar = (n) => `${icon('paper')}<span>Papers ${n}/8</span><span class="pips">${Array.from({ length: 8 }, (_, i) => `<i class="${i < n ? (i > 4 ? 'red' : 'on') : ''}"></i>`).join('')}</span>`;

export const hud = ({ tag, name, red, endless }) => `<div class="screen hud">
  <div class="floor-tag"><b class="${red ? 'red' : ''}">${tag}</b><span>${name}</span></div>
  <div class="words" id="words"></div>
  <div class="top-right">${endless ? '' : '<div class="clock"><b>5:59</b><span id="lost"></span></div>'}${ib('pause', 'Pause', 'pause')}</div>
  <div id="banner"></div>
  <div id="upg"></div>
  <div class="papers" id="papers"></div>
  <div class="pad" id="pad" aria-label="Drag to walk"><i id="knob"></i></div>
  <div class="verbs">${btn('Ask', { a: 'none', k: 'ask', ic: 'ask', hint: 'Hold Space', cls: 'b-ask' })}${btn('No', { a: 'no', k: 'no', ic: 'no', hint: 'N', cls: 'b-no' })}</div>
</div>`;

export function updateHud(root, s) {
  const q = (id) => root.querySelector(id);
  const set = (el, key, html) => { if (el && el._k !== key) { el._k = key; el.innerHTML = html; } };
  set(q('#papers'), s.papers, papersBar(s.papers));
  if (s.hint != null) set(q('#words'), `${s.hint}|${s.got}`, words(s.hint, s.got));
  if (s.lost != null) set(q('#lost'), s.lost, `Lost ${timeText(s.lost)}`);
  if (s.wave != null) set(q('#words'), s.time + s.wave, `<div class="clock wave"><b>${s.time}</b><span>Best ${s.best}</span></div>`);
  const no = q('.b-no');
  const cd = Math.ceil(s.noCd);
  if (no && no._cd !== cd) { no._cd = cd; no.className = `btn b-no ${cd ? 'off' : 'no'}`; no.querySelector('span').textContent = cd ? `Ready in ${cd}` : 'No'; }
}

export const hint = (html) => `<div class="hint">${html}</div>`;

export const lift = ({ next, quote, extra, cards, clue }) => {
  const f = FLOORS[next];
  return `<div class="screen lift">
  <div class="lift-left">
    <div class="steps">${[1, 2, 3, 4].map((i) => `<span class="${i === next + 1 ? 'on' : ''}">${i}</span>`).join('')}<em>Going up</em></div>
    <h1 class="h">${['', 'He got it from his boss', 'He got it from a mother-in-law', 'She got it from Grandma'][next]}</h1>
    <div class="row end">${pic(f.who, 5)}<div class="panel quote">“${esc(quote)}”</div></div>
    <p class="yellow">${esc(extra)}</p>
  </div>
  <div class="lift-right">
    ${cards.length ? `<h1 class="h">Put one thing in writing</h1><p>Pick one. It lasts the whole run.</p><div class="cards">${cards.map((u, i) => card(u, i)).join('')}</div>` : `<h1 class="h">Grandma’s floor</h1><p>You have every clue. Now say what she asked for.</p>${btn('Step into the kitchen', { a: 'card', v: '', k: 'go', ic: 'up', key: 'Enter', hint: 'Enter' })}`}
    <div class="panel clue"><span>${icon('check', 2)} Clue: ${esc(clue)}</span><span>${icon('paper', 2)} The lift takes 3 papers off you</span></div>
  </div>
</div>`;
};
const card = (id, i) => { const u = UPGRADES.find((q) => q.id === id); return `<button type="button" class="upcard" data-a="card" data-v="${u.id}" data-key="Digit${i + 1}"><span class="row between"><i>${icon(u.icon, 3)}</i><kbd>${i + 1}</kbd></span><b>${u.name}</b><span>${u.text}</span></button>`; };
export const pickCards = (wave, cards) => `<div class="screen center shade"><div class="panel cards-panel"><h1 class="h">Wave ${wave} done</h1><p>Pick one. It lasts the whole run.</p><div class="cards">${cards.map((u, i) => card(u, i)).join('')}</div></div></div>`;

export const kitchen = ({ hints, answers, wrong, say }) => `<div class="screen kitchen">
  <div class="floor-tag"><b>4</b><span>Kitchen</span></div>
  <div class="top-right"><div class="clock"><b>5:59</b><span id="lost"></span></div>${ib('pause', 'Pause', 'pause')}</div>
  <div class="grandma-says">${esc(say)}</div>
  <div class="answers"><div class="hints">${hints.map((h) => `<span>${esc(h)}</span>`).join('')}</div><div class="cards">${answers.map((a, i) => (wrong.includes(a) ? `<div class="answer wrong">${icon('no', 3)}<span>${esc(a)}<small>Not that. Lost 2 hours.</small></span></div>` : `<button type="button" class="answer" data-a="answer" data-v="${esc(a)}" data-key="Digit${i + 1}"><kbd>${i + 1}</kbd><span>${esc(a)}</span></button>`)).join('')}</div></div>
</div>`;

export const reveal = (truth) => `<div class="screen reveal shade">
  <img class="confetti l" alt="" src="/assets/fx_confetti.png"><img class="confetti r" alt="" src="/assets/fx_confetti.png">
  <div class="granny">${pic('grandma', 7)}</div>
  <div class="reveal-text"><h1 class="six">6:00</h1><div class="panel truth"><b>Grandma</b><h1 class="h">“${esc(truth)}”</h1></div><p>That was the whole thing. It takes you 4 seconds.</p>${btn(/\blist\b/i.test(truth) ? 'Write the list' : 'Do the thing', { a: 'result', k: 'go', ic: 'pen', key: 'Enter', hint: 'Enter' })}</div>
</div>`;

const row = (a, b) => `<div class="cv-row"><small>${a}</small><b>${b}</b></div>`;
export const result = ({ asked, wanted, lost, skill, quote }) => `<div class="screen result teal-bg">
  <div class="panel cv"><div class="cv-top">${pic('hero_tired', 2)}<div><h1 class="h">Your new CV</h1><span>ibuiltagame.cv</span></div></div><div class="cv-body">${row('They asked for', esc(asked))}${row('They wanted', esc(wanted))}<div class="row gap">${row('Time lost', `<span class="lost">${timeText(lost)}</span>`)}${row('Skill', skill)}</div>${row('Reference from the client', `“${quote}”`)}</div></div>
  <div class="cv-side"><h1 class="h">Beat that.</h1><p>My real record is 1 whole day. That job was very simple too.</p>${btn('Now you be the client', { a: 'dare', k: 'go', ic: 'send' })}${btn('Play again', { a: 'setup', ic: 'again', key: 'KeyR', hint: 'R' })}${btn('Copy my CV', { a: 'copycv', ic: 'copy', key: 'KeyC', hint: 'C' })}${btn('Title', { a: 'title', ic: 'home', key: 'Escape', hint: 'Esc' })}</div>
</div>`;

const step = (n, who, t) => `<div class="step">${pic(n, 1.6)}<div><b>${who}</b><p>${esc(t)}</p></div></div>`;
export const dare = ({ text, out, busy, left }) => `<div class="screen dare wine">
  <div class="dare-in">
    <h1 class="h">You’re the client now</h1>
    <label>What do you want your friend to do?<textarea id="ask" maxlength="80">${esc(text)}</textarea></label>
    <p class="note"><span id="count">${text.length}</span> of 80 letters. Anyone with the link can find out what you typed.</p>
    <div id="dare-err" class="err"></div>
    <div class="row" id="go-row">${out ? '' : ruinButton(busy)}</div>
    <div>${btn('Back', { a: 'back', ic: 'back', key: 'Escape', hint: 'Esc' })}</div>
  </div>
  ${out || busy ? `<div class="panel hears"><h1 class="h">Your friend will hear</h1>${out ? `${step('mil', 'Mother-in-law', out.mil)}${step('boss', 'Boss', out.boss)}${step('client', 'Client', out.client)}<div class="row">${btn('Copy link', { a: 'copylink', k: 'ask', ic: 'link', key: 'KeyC', hint: 'C' })}${left ? btn('Again', { a: 'ruin', ic: 'again' }) : ''}</div><p class="note">You can press Again ${left} more time${left === 1 ? '' : 's'}.</p>` : `<div class="row whisper">${pic('mil', 3)}${pic('boss', 3)}${pic('client', 3)}</div>${typing()}`}</div>` : ''}
</div>`;

export const friend = (quote) => `<div class="screen friend shade">
  <div class="friend-in"><h1 class="h">Someone needs one small thing from you</h1><div class="panel quote">“${esc(quote)}”</div><p>They said it would be quick.</p><div class="row wrap">${btn('Find out what they meant', { a: 'friendgo', k: 'go', ic: 'up', key: 'Enter', hint: 'Enter' })}${btn('What is this?', { a: 'howto' })}</div></div>
  <div class="friend-pic">${pic('small2', 5.4)}</div>
</div>`;

export const broken = () => `<div class="screen center shade"><div class="panel narrow"><h1 class="h">This request got lost on the way. Very realistic.</h1>${btn('Start my own', { a: 'title', k: 'go', ic: 'play', key: 'Enter', hint: 'Enter' })}</div></div>`;

export const buried = (away) => `<div class="screen buried">
  <h1 class="h yellow">It’s 5:59 again</h1><p class="chip dark">Buried under 8 yeses.${away > 0 ? ` You were ${away} word${away === 1 ? '' : 's'} away.` : ''}</p><p class="chip teal">Next time, ask before it touches you.</p>
  <div class="row foot">${btn('Try again', { a: 'retry', k: 'go', ic: 'again', key: 'KeyR', hint: 'R', cls: 'big' })}${btn('Title', { a: 'title', ic: 'home', key: 'Escape', hint: 'Esc' })}</div>
</div>`;

export const pause = (endless, onFloor) => `<div class="screen center shade"><div class="panel menu"><h1 class="h">Tea break</h1>${btn('Resume', { a: 'resume', k: 'go', ic: 'play', key: 'Escape', hint: 'Esc' })}${btn(endless ? 'Start overtime again' : onFloor ? 'Restart floor, +2 h' : 'Restart this floor', { a: 'restart', ic: 'again', key: 'KeyR', hint: 'R' })}${btn('How to play', { a: 'howto', ic: 'ask' })}${btn('Settings', { a: 'settings', ic: 'gear' })}${btn('Quit to title', { a: 'quit', ic: 'home' })}${onFloor && !endless ? '<p class="note">A restart adds 2 hours and clears this floor’s papers.</p>' : ''}</div></div>`;

export const quit = (text) => `<div class="screen center shade"><div class="panel narrow"><h1 class="h">Leave this run?</h1><p>${text}</p><div class="row">${btn('Stay', { a: 'stay', k: 'go', ic: 'play', key: 'Escape', hint: 'Esc' })}${btn('Leave', { a: 'title', k: 'no', ic: 'home' })}</div></div></div>`;

export const overtimeOver = ({ time, best, line }) => `<div class="screen over wine-dark">
  <p>You lasted</p><h1 class="h huge yellow">${time}</h1>
  <div class="row wrap">${best ? `<span class="chip teal">${icon('star', 2)} New best</span>` : ''}<span>${line}</span></div>
  <div class="row wrap foot">${btn('Once more', { a: 'overtime', k: 'go', ic: 'again', key: 'KeyR', hint: 'R', cls: 'big' })}${btn('Copy my time', { a: 'copytime', ic: 'copy', key: 'KeyC', hint: 'C' })}${btn('Title', { a: 'title', ic: 'home', key: 'Escape', hint: 'Esc' })}</div>
</div>`;

const slider = (id, label, v) => `<label class="slider"><span>${label}</span><input type="range" min="0" max="100" step="10" id="${id}" value="${v}"><em id="${id}-v">${v}%</em></label>`;
const toggle = (id, label, d, on) => `<label class="toggle"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><i></i><span>${label}<small>${d}</small></span></label>`;
export const settings = (s) => `<div class="screen center blue"><div class="panel settings">
  <div class="row between"><h1 class="h">Settings</h1>${btn('Done', { a: 'back', k: 'go', ic: 'check', key: 'Escape', hint: 'Esc' })}</div>
  ${slider('music', 'Music', Math.round(s.music * 100))}${slider('sounds', 'Sounds', Math.round(s.sounds * 100))}${slider('shake', 'Screen shake', Math.round(s.shake * 100))}
  <div class="toggles">${toggle('voices', 'Voices', 'Characters speak their lines', s.voices)}${toggle('flash', 'Less flashing', 'Soft colours, no flashes', !s.flash)}${toggle('motion', 'Less motion', 'Rooms never tilt or spin', !s.motion)}${toggle('easy', 'Easy mode', 'Requests walk 30% slower', s.easy)}</div>
</div></div>`;
