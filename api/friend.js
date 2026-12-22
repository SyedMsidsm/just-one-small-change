import { handler, ruin, clip } from '../lib/ai.js';
export default handler(({ text }) => (clip(text, 80) ? () => ruin(text) : null));
