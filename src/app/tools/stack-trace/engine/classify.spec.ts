import { loadFixture } from '../../../../../test-support/fixtures';
import {
  defaultFrameworkPrefixes,
  frameClassifier,
  guessUserPackage,
  parsePrefixes,
} from './classify';
import { extractTraces, type StackFrame } from './parse';

describe('stack frame classification', () => {
  it('auto-guesses the user package from the Spring log fixture', () => {
    const log = loadFixture('fixtures/stacktraces/spring-boot.log');
    const exceptions = [...extractTraces(log)].map((item) => item.exception);
    expect(guessUserPackage(exceptions)).toBe('demo');
    const classify = frameClassifier(['demo'], defaultFrameworkPrefixes);
    const frames = exceptions[0].frames;
    expect(classify(frames[0])).toBe('user');
    expect(classify(frames[2])).toBe('framework');
  });

  it('matches package boundaries and collapses generated proxy frames in application packages', () => {
    const classify = frameClassifier(parsePrefixes('demo., com.example demo'), ['vendor.runtime']);
    const kind = (className: string) => classify({ className } as StackFrame);
    expect(kind('demo.Service')).toBe('user');
    expect(kind('demography.Service')).toBe('other');
    expect(kind('demo.Service$$SpringCGLIB$$0')).toBe('framework');
    expect(kind('demo.$Proxy21')).toBe('framework');
    expect(kind('vendor.runtime.Engine')).toBe('framework');
    expect(kind('java.lang.Thread')).toBe('other');
  });
});
