import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';

interface BuildStats {
  outputs: Record<
    string,
    {
      inputs: Record<string, { bytesInOutput: number }>;
      imports: { path: string; kind: string; external?: boolean }[];
    }
  >;
}

test('codemirror is not in the initial chunk', () => {
  mkdirSync('tmp', { recursive: true });
  const folder = mkdtempSync(join(resolve('tmp'), 'devbench-bundle-'));
  try {
    execFileSync(
      process.execPath,
      [
        'node_modules/@angular/cli/bin/ng.js',
        'build',
        '--stats-json',
        '--base-href',
        './',
        '--output-path',
        folder,
      ],
      { stdio: 'inherit' },
    );

    const { outputs } = JSON.parse(
      readFileSync(join(folder, 'browser-stats.json'), 'utf8'),
    ) as BuildStats;
    const browser = join(folder, 'browser');
    const html = readFileSync(join(browser, 'index.html'), 'utf8');
    const initial = new Set(
      [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)].map((match) => match[1]),
    );
    assert.ok(
      [...initial].some((file) => file in outputs),
      'Expected a bootstrap script in build stats',
    );

    for (const file of initial) {
      for (const dependency of outputs[file]?.imports ?? []) {
        if (dependency.kind !== 'dynamic-import' && !dependency.external) {
          initial.add(posix.join(posix.dirname(file), dependency.path));
        }
      }
    }

    const editorChunks = Object.entries(outputs)
      .filter(([, output]) =>
        Object.entries(output.inputs).some(
          ([path, input]) => path.includes('node_modules/@codemirror/') && input.bytesInOutput > 0,
        ),
      )
      .map(([name]) => name);
    assert.ok(editorChunks.length > 0, 'Expected CodeMirror in the build');
    assert.deepEqual(
      editorChunks.filter((chunk) => initial.has(chunk)),
      [],
    );

    const gzipBytes = [...initial]
      .filter((file) => file.endsWith('.js'))
      .reduce((size, file) => size + gzipSync(readFileSync(join(browser, file))).length, 0);
    assert.ok(gzipBytes <= 350_000, `Initial JavaScript is ${gzipBytes} bytes gzip (max 350,000)`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
