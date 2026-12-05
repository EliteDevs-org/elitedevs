import { cp, mkdir, rm } from 'node:fs/promises';
import { basename } from 'node:path';

const root = new URL('../', import.meta.url);
const staging = new URL('.site-client/', root);

await rm(staging, { recursive: true, force: true });
await mkdir(staging, { recursive: true });

for (const name of [
  'index.html', 'about.html', 'contact.html', 'developer.html',
  'extension-chromewebstore.html', 'favicon.png', 'data', 'images',
  'analytics-privacy.html',
  'play', 'projects', 'resources', 'scripts', 'styles',
]) {
  await cp(new URL(name, root), new URL(name, staging), {
    recursive: true,
    filter: (source) => {
      const file = basename(source);
      return !file.startsWith('.') && file !== 'generate-portfolio.mjs';
    },
  });
}

