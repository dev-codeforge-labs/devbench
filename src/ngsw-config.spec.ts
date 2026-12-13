import { readFileSync } from 'node:fs';
import { Generator } from '@angular/service-worker/config';
import { expect, it } from 'vitest';

it('prefetches index and caches every lazy JS chunk for first-visit offline use', async () => {
  const config = JSON.parse(readFileSync('ngsw-config.json', 'utf8'));
  const scripts = ['/main-ABC.js', '/chunk-DECODER.js', '/workers/worker-DECODER.js', '/chunk-ES.js'];
  const assets = ['/media/icons.woff2', '/assets/data/java/versions.json'];
  const files = ['/index.html', '/theme-init.js', ...scripts, ...assets];
  const generator = new Generator(
    {
      list: async () => files,
      hash: async (file) => file,
      read: async () => '',
      write: async () => undefined,
    },
    './',
  );

  const manifest = await generator.process(config);
  expect(manifest).toMatchObject({
    index: './index.html',
    assetGroups: [
      { name: 'shell', installMode: 'prefetch', urls: ['./index.html', './theme-init.js'] },
      {
        name: 'offline-tools',
        installMode: 'prefetch',
        urls: [...scripts, ...assets].map((file) => '.' + file).sort(),
      },
    ],
  });
});
