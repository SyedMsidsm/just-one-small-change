import { handler, floorLines, clip } from '../lib/ai.js';
export default handler(({ floor, job, behaviour }) => (['client', 'boss', 'mil'].includes(floor) && clip(job, 80) ? () => floorLines(floor, job, behaviour) : null));
