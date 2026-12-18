import { loadFixture } from '../../../../../test-support/fixtures';
import { defaultFrameworkPrefixes } from './classify';
import { extractTraces, rootFirst } from './parse';
import { analyzeTrace } from './trace-view';

describe('Java stack trace parsing', () => {
  it('parses nested causes, suppressed and expands ... n more', () => {
    for (const version of ['jdk8', 'jdk21']) {
      const [nested, suppressed, multiline] = [
        ...extractTraces(loadFixture('fixtures/stacktraces/' + version + '/nested.txt')),
      ];
      const chain = rootFirst(nested.exception);
      expect(chain.map(({ className, frames }) => [className, frames.length])).toEqual([
        ['java.io.IOException', 4],
        ['java.io.UncheckedIOException', 4],
        ['StackTraces$AppException', 3],
        ['StackTraces$AppException', 2],
      ]);
      expect(chain[0].frames.map(({ methodName }) => methodName)).toEqual([
        'level3',
        'level2',
        'level1',
        'main',
      ]);
      expect(chain[0].frames[0]).toBe(chain[1].frames[0]);
      const children = suppressed.exception.suppressed;
      expect(children.map(({ message }) => message)).toEqual([
        'Failed to close second',
        'Failed to close first',
      ]);
      for (const child of children) {
        expect(child.frames.map(({ methodName }) => methodName)).toEqual([
          'close',
          'suppressed',
          'main',
        ]);
        expect(child.frames[2]).toBe(suppressed.exception.frames[1]);
      }
      expect(multiline.exception.frames[0].methodName).toBe('multiLine');
    }
  });

  it('handles module prefixes and multi-line messages', () => {
    const [trace] = [...extractTraces(loadFixture('fixtures/stacktraces/logging/java.txt'))];
    expect(trace.exception.message).toBe('Outer failure:\ninput rejected\n');
    expect(trace.exception.frames).toMatchObject([
      {
        prefix: 'app//',
        className: 'demo.Service',
        methodName: 'run',
        location: 'Service.java:12',
      },
      {
        prefix: 'java.base@21/',
        className: 'java.lang.Thread',
        methodName: 'run',
        location: 'Thread.java:833',
      },
    ]);
    const [suppressed] = trace.exception.suppressed;
    expect(suppressed.cause?.message).toBe('Cleanup cause');
    expect(suppressed.cause?.frames).toEqual(suppressed.frames);
    expect(suppressed.suppressed.map(({ message }) => message)).toEqual(['Nested cleanup failure']);
    expect(trace.exception.cause?.cause).toMatchObject({
      className: 'java.lang.IllegalStateException',
      circular: true,
      message: 'Outer failure:\ninput rejected\n',
      frames: [],
    });
  });

  it('keeps suppressed exceptions with their enclosing trace in the root-first view', () => {
    const source = loadFixture('fixtures/stacktraces/logging/java.txt');
    const { exceptions } = analyzeTrace(source, {
      userPrefixes: ['demo'],
      frameworkPrefixes: defaultFrameworkPrefixes,
    });
    expect(
      exceptions.map(({ relation, depth, className }) => [relation, depth, className]),
    ).toEqual([
      ['circular', 0, 'java.lang.IllegalStateException'],
      ['wrapper', 0, 'java.io.IOException'],
      ['wrapper', 0, 'java.lang.IllegalStateException'],
      ['suppressed', 1, 'java.lang.IllegalStateException'],
      ['suppressed', 1, 'java.lang.IllegalArgumentException'],
      ['suppressed', 2, 'java.lang.UnsupportedOperationException'],
    ]);
    expect(exceptions[2].frames.map(({ kind }) => kind)).toEqual(['user', 'framework']);
  });
});
