// Every tunable number. World units are pixels of the 640x360 art.
export const CFG = {
  w: 640, h: 360,
  walk: { x0: 22, x1: 618, y0: 128, y1: 346 },
  hero: { speed: 184, askSlow: 0.4, paperSlow: 0.08, safe: 1.2, radius: 17 },
  ask: { time: 0.7, radius: 88, minutes: 2 },
  no: { radius: 120, push: 180, stun: 1, recharge: 5, followups: 2, followDelay: 3 },
  maxPapers: 8, paperMinutes: 60, wrongMinutes: 120, retryMinutes: 120,
  chaiOff: 2, liftOff: 3, warn: 0.6,
  spawnEvery: [3.6, 3.1, 2.7],
  maxAtOnce: [5, 7, 9],
  words: [4, 5, 6],
  chaiAt: [9, 16],
  // speeds are px/s on the 640x360 room
  req: {
    small: { speed: 88, papers: 1, anim: 'small-walk' },
    also: { speed: 96, papers: 1, anim: 'also-walk' },
    urgent: { speed: 68, papers: 1, anim: 'urgent-walk', tell: 0.6, dash: 380, dashTime: 0.5 },
    loveit: { speed: 60, papers: 2, anim: 'loveit-hop', asks: 2 },
    voice: { speed: 140, papers: 2, anim: 'voice-roll' },
  },
  // which requests each floor can send, repeated = more often
  mix: [
    ['small', 'small', 'small', 'also', 'loveit'],
    ['small', 'small', 'also', 'urgent', 'loveit', 'voice'],
    ['small', 'also', 'urgent', 'loveit', 'loveit', 'voice'],
  ],
  easySlow: 0.7,
  overtime: { wave: 30, twistEvery: 3 },
  ai: { timeoutMs: 6500 },
};

export const FLOORS = [
  { id: 'cafe', name: 'Café', who: 'client', person: 'The client', anim: 'client-talk', at: [490, 176], start: [330, 262], lift: [588, 138], bubble: '#1fb8a6', ink: '#2b1533' },
  { id: 'office', name: 'Office', who: 'boss', person: 'His boss', anim: 'boss-talk', at: [352, 176], start: [330, 268], lift: [588, 138], bubble: '#4a5bd0', ink: '#ffffff' },
  { id: 'wedding', name: 'Wedding', who: 'mil', person: 'The mother-in-law', anim: 'mil-wave', at: [322, 172], start: [320, 290], lift: [588, 138], bubble: '#c41f74', ink: '#ffffff' },
  { id: 'kitchen', name: 'Kitchen', who: 'grandma', person: 'Grandma', anim: 'grandma-chai', at: [402, 262], start: [240, 262], lift: [588, 138], bubble: '#9d8be0', ink: '#2b1533' },
];

export const UPGRADES = [
  { id: 'contract', name: 'Signed contract', icon: 'pen', text: 'No is ready again in 3 seconds, not 5.' },
  { id: 'shoes', name: 'Good shoes', icon: 'up', text: 'You walk 15% faster.' },
  { id: 'brief', name: 'Clear brief', icon: 'check', text: 'Each floor starts with 1 word found.' },
  { id: 'loud', name: 'Loud voice', icon: 'ask', text: 'Your Ask ring is 30% wider.' },
  { id: 'halfup', name: 'Half upfront', icon: 'paper', text: 'The first paper on each floor is free.' },
  { id: 'receipts', name: 'Read receipts off', icon: 'no', text: 'Only 1 follow-up after No.' },
  { id: 'strongchai', name: 'Strong chai', icon: 'star', text: 'Chai takes 4 papers off.' },
  { id: 'dnd', name: 'Do not disturb', icon: 'pause', text: 'Half as many voice notes.' },
];

export const TWISTS = ['spin', 'hats', 'lights_off', 'ice', 'big', 'tiny', 'bounce', 'gold'];

export const timeText = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m} m`);
export const skillFor = (m) => (m < 60 ? 'Mind reader' : m < 180 ? 'Asks good questions' : m < 480 ? 'Very flexible person' : 'Says yes to everything');
export const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const rand = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
