import { handler, mystery, clip } from '../lib/ai.js';
export default handler(({ job }) => (clip(job, 80) ? () => mystery(job) : null));
