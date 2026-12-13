import { describe, expect, it } from 'vitest';
import { cron } from '../tool';
import { parseCron } from './parse';

describe('parseCron', () => {
  it('rejects ? in unix and requires it in quartz day fields', () => {
    for (const expression of ['0 0 ? * MON', '0 0 * * ?'])
      expect(() => parseCron(expression, 'unix')).toThrow();
    for (const expression of ['0 0 0 * * *', '0 0 0 ? * ?', '0 0 0 3 * MON'])
      expect(() => parseCron(expression, 'quartz')).toThrow();
    expect(parseCron('0 0 0 ? * 1', 'quartz').fields.dow.values).toEqual([0]);
    expect(parseCron('0 0 0 ? * 1', 'spring').fields.dow.values).toEqual([1]);
  });
  it('reports error position for out-of-range values', () => {
    expect(() => parseCron('  3,60 4 * * *', 'unix')).toThrow(
      expect.objectContaining({ position: 4, code: 'range' }),
    );
    expect(() => parseCron('1 2 4-32 * *', 'unix')).toThrow(
      expect.objectContaining({ position: 6, code: 'range' }),
    );
  });
  it('rejects misplaced modifiers, malformed lists and invalid increments', () => {
    for (const text of ['*/0 0 * * *', '1, 0 * * *', '0 0 L * *', '0 0 * FOO *', '0 0 * * 2#6'])
      expect(() => parseCron(text, 'unix')).toThrow();
    expect(() => parseCron('@daily', 'quartz')).toThrow();
  });
  it('detects cron syntax or macros and ignores prose', () => {
    for (const s of ['0 0 13 * 5', '0 30 9 ? JAN MON#2 2027', '@monthly'])
      expect(cron.detect?.(s)?.toolId).toBe('cron');
    expect(cron.detect?.('Hello there I am here')).toBeNull();
  });
});
