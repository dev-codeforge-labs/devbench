import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { redact, scanSecrets } from './scan';

it('keeps first and last four', () => {
  const key = 'ghp_' + randomBytes(18).toString('hex');
  const value = randomBytes(3).toString('hex');
  const input = ['header', 'token=' + key, 'pwd=' + value, 'unchanged'].join('\r\n');
  const findings = scanSecrets(input);
  expect(findings.map((f) => [f.ruleId, f.line, f.column])).toEqual([
    ['github', 2, 7],
    ['assignment', 3, 5],
  ]);
  expect(redact(input, findings, 'edges')).toBe(
    ['header', 'token=ghp_****' + key.slice(-4), 'pwd=[REDACTED]', 'unchanged'].join('\r\n'),
  );
  expect(redact(input, findings, 'full')).toBe(
    input.replace(key, '[REDACTED]').replace(value, '[REDACTED]'),
  );
  expect(redact(input, findings, 'rule')).toBe(
    input.replace(key, '[github]').replace(value, '[assignment]'),
  );
  expect(redact('clean', [], 'edges')).toBe('clean');
});

it('masks complete multiline assignments and preserves the following setting', () => {
  const part = () => randomBytes(6).toString('hex');
  for (const header of ['|', '>-']) {
    const value = header + ' # folded or literal\n    ' + part() + '\n\n    ' + part();
    const source = 'db:\n  password: ' + value + '\n  host: local';
    expect(redact(source, scanSecrets(source), 'full')).toBe(source.replace(value, '[REDACTED]'));
  }
  const continued = [part(), '  ' + part(), '  ' + part()].join('\\\r\n');
  const source = 'db.password=' + continued + '\r\nport=80';
  expect(redact(source, scanSecrets(source), 'full')).toBe(source.replace(continued, '[REDACTED]'));
  const quoted = part() + '\n' + part();
  const env = 'export TOKEN="' + quoted + '"\nport=80';
  expect(redact(env, scanSecrets(env), 'full')).toBe(env.replace(quoted, '[REDACTED]'));
  expect(scanSecrets(JSON.stringify({ password: '', port: 80 }))).toEqual([]);
});

it('preserves a high-severity provider warning inside a broader assignment', () => {
  const credential = 'Bearer ghp_' + randomBytes(18).toString('hex');
  const input = 'token=' + credential;
  const findings = scanSecrets(input);
  expect(findings.map((f) => [f.ruleId, f.severity])).toEqual([['github', 'high']]);
  expect(redact(input, findings, 'rule')).toBe('token=[github]');
});

it('masks an entire braced JDBC password with an embedded delimiter', () => {
  const value =
    '{' + randomBytes(5).toString('hex') + ';}} ' + randomBytes(6).toString('hex') + '}';
  const source = 'jdbc:sqlserver://local;password=' + value + ';encrypt=true';
  expect(redact(source, scanSecrets(source), 'full')).toBe(source.replace(value, '[REDACTED]'));
});
