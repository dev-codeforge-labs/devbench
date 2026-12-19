import { Worker } from 'node:worker_threads';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { loadFixture } from '../../../../../test-support/fixtures';
import type { WorkerResponse } from '../../../core/worker/protocol';
import type { GcLog } from './model';
import { parseGcLog } from './parse';

// Adapt Node's worker_threads port to the browser worker entry point. Node's
// TypeScript loader needs the extension that the Angular bundler resolves.
const bridge = `
  const { parentPort, workerData } = require('node:worker_threads');
  const { registerHooks } = require('node:module');
  registerHooks({ resolve(name, context, next) {
    return next(name.startsWith('.') && !require('node:path').extname(name) ? name + '.ts' : name, context);
  } });
  globalThis.self = {
    addEventListener(type, cb) { parentPort.on(type, data => cb({ data })); },
    postMessage(message) { parentPort.postMessage(message); }
  };
  require(workerData);
`;

it('parses a 200 MiB log in the worker with progress in under 15 seconds', async () => {
  const fixture = loadFixture('fixtures/gc-log/jdk21/g1.log').trimEnd() + '\n';
  const copies = Math.ceil((200 * 1024 ** 2) / fixture.length);
  const eventCount = parseGcLog(fixture).events.length * copies;
  const worker = new Worker(bridge, {
    eval: true,
    workerData: resolve('src/app/tools/gc-log/gc-log.worker.ts'),
  });
  const progress: number[] = [];
  try {
    const complete = new Promise<GcLog>((accept, reject) => {
      worker.on('error', reject);
      worker.on('message', (response: WorkerResponse<GcLog>) => {
        if (response.type === 'progress') progress.push(response.progress);
        else if (response.type === 'result') accept(response.payload);
        else reject(new Error(response.error.message));
      });
    });
    const input = fixture.repeat(copies);
    const start = performance.now();
    worker.postMessage({ id: 1, type: 'run', payload: input });
    const log = await complete;
    expect(performance.now() - start).toBeLessThan(15000);
    expect(log.events).toHaveLength(eventCount);
    expect(log.unparsed).toEqual([]);
    expect(progress[0]).toBeGreaterThan(0);
    expect(progress[0]).toBeLessThan(1);
    expect(progress.at(-1)).toBe(1);
  } finally {
    await worker.terminate();
  }
}, 25000);
