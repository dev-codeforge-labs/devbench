import { describe, expect, it } from 'vitest';
import { loadFixture } from './fixtures';

const JDKS = ['8', '11', '17', '21', '25'];
const DEADLOCKS = ['deadlock-sync', 'deadlock-lock'];

describe('thread dump fixtures', () => {
  for (const jdk of JDKS) {
    for (const scenario of DEADLOCKS) {
      for (const tool of ['jstack', 'jcmd']) {
        it(`every JDK dump contains the expected deadlock banner (jdk${jdk} ${scenario} ${tool})`, () => {
          const text = loadFixture(`fixtures/threads/jdk${jdk}/${scenario}.${tool}.txt`);
          expect(text).toContain('Found one Java-level deadlock');
          expect(text).toContain('Found 1 deadlock.');
          expect(text.trimEnd().length).toBeGreaterThan(500);
        });
      }
    }

    it(`jdk${jdk} dumps are complete (header and thread names)`, () => {
      const text = loadFixture(`fixtures/threads/jdk${jdk}/blocking-queue.jstack.txt`);
      expect(text).toContain('Full thread dump');
      for (const n of [1, 2, 3]) expect(text).toContain(`"queue-consumer-${n}"`);
      expect(loadFixture(`fixtures/threads/jdk${jdk}/busy-pool.jstack.txt`)).toContain('"busy-pool-');
    });

    it(`jdk${jdk} has three stuck-loop dumps`, () => {
      for (const n of [1, 2, 3]) {
        expect(loadFixture(`fixtures/threads/jdk${jdk}/stuck-loop.${n}.jstack.txt`)).toContain('"stuck-loop"');
      }
    });
  }

  for (const jdk of ['21', '25']) {
    it(`jdk${jdk} JSON dumps parse and virtual threads are present`, () => {
      const deadlock = JSON.parse(loadFixture(`fixtures/threads/jdk${jdk}/deadlock-sync.json`)) as { threadDump: unknown };
      expect(deadlock.threadDump).toBeDefined();
      const virtual = loadFixture(`fixtures/threads/jdk${jdk}/virtual-threads.json`);
      expect(JSON.parse(virtual)).toHaveProperty('threadDump');
      expect(virtual).toContain('virtual-parked-1');
      expect(virtual).toContain('virtual-pinned-1');
      expect(loadFixture(`fixtures/threads/jdk${jdk}/virtual-threads.jstack.txt`)).toContain('Full thread dump');
    });
  }
});

describe('stack trace fixtures', () => {
  for (const jdk of ['8', '21']) {
    it(`jdk${jdk} nested traces include Caused by, Suppressed, ... n more and multi-line messages`, () => {
      // Git can check the capture out with CRLF on Windows.
      const text = loadFixture(`fixtures/stacktraces/jdk${jdk}/nested.txt`).replace(/\r\n/g, '\n');
      expect(text.match(/^Caused by: /gm)).toHaveLength(3);
      expect(text).toContain('\tSuppressed: ');
      expect(text).toMatch(/\.\.\. \d+ more/);
      expect(text).toContain('Validation failed:\n  - name must not be blank');
    });
  }

  it('the Spring Boot log has 200+ repeated exceptions and distinct ones', () => {
    const text = loadFixture('fixtures/stacktraces/spring-boot.log');
    expect(text.match(/Caused by: java\.sql\.SQLException/g)!.length).toBeGreaterThanOrEqual(200);
    expect(text).toContain('ClassCastException');
    expect(text).toContain('UnsupportedOperationException');
    expect(text).toContain('Suppressed: ');
  });
});
