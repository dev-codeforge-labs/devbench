// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { corpus } from './corpus.test-data';
import { generateJava, type JavaTarget } from './generate-java';
import { parseCurl } from './options';

it('generated HttpClient, RestTemplate, WebClient and RestClient compile', () => {
  const directory = mkdtempSync(join(tmpdir(), 'devbench-curl-'));
  try {
    copyFileSync('fixtures/generators/curl-compile/pom.xml', join(directory, 'pom.xml'));
    const sources = join(directory, 'src', 'main', 'java');
    mkdirSync(sources, { recursive: true });
    const targets: JavaTarget[] = ['httpClient', 'restTemplate', 'webClient', 'restClient'];
    let index = 0;
    for (const line of Object.values(corpus)) {
      const request = parseCurl(line).request;
      for (const target of targets) {
        const name = `Snippet${index++}`;
        writeFileSync(join(sources, name + '.java'), generateJava(request, target, name).code, 'utf8');
      }
    }

    const compile = (offline: boolean) => {
      const args = ['-B', '-q', ...(offline ? ['-o'] : []), 'compile'];
      return process.platform === 'win32'
        ? spawnSync(process.env['ComSpec'] ?? 'cmd.exe', ['/d', '/c', 'mvn.cmd', ...args], {
            cwd: directory, encoding: 'utf8', timeout: 100_000,
          })
        : spawnSync('mvn', args, { cwd: directory, encoding: 'utf8', timeout: 100_000 });
    };
    let result = compile(true);
    if (result.status !== 0 && /offline mode|has not been downloaded/.test(result.stdout + result.stderr)) {
      result = compile(false);
      if (result.status === 0) result = compile(true);
    }
    expect(result.error).toBeUndefined();
    expect(result.status, result.stdout + result.stderr).toBe(0);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 240_000);
