// Remove the deploy shadow only, after release tests verify the checked-in archive seed.
import { unlink } from 'node:fs/promises';
await unlink(new URL('../dist/assets/ai-news/published.json', import.meta.url));
