import { rm } from 'node:fs/promises';

// tsc only adds files. Without this, one whose source is gone would still be packed.
await rm(new URL('../packages/react/dist', import.meta.url), { recursive: true, force: true });
