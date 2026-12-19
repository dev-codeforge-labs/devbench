import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { rules } from './rules';
import { scanSecrets } from './scan';

const hex = (length: number) => randomBytes(length).toString('hex').slice(0, length);
const aws = randomBytes(30).toString('base64');
const account = randomBytes(64).toString('base64');
const signature = encodeURIComponent(randomBytes(32).toString('base64'));
const pem = [
  '-----BEGIN ' + 'PRIVATE KEY-----',
  randomBytes(36).toString('base64'),
  '-----END ' + 'PRIVATE KEY-----',
].join('\n');
const jwt = [{ alg: 'HS256' }, { sub: 'fixture' }]
  .map((item) => Buffer.from(JSON.stringify(item)).toString('base64url'))
  .concat(hex(32))
  .join('.');
const urlPass = hex(12);
const github = ['ghp_', 'gho_', 'ghs_', 'github_pat_'].map(
  (prefix) => prefix + hex(prefix === 'github_pat_' ? 82 : 36),
);
const webhook = [
  'https://hooks.slack.com/services',
  'T' + hex(8).toUpperCase(),
  'B' + hex(8).toUpperCase(),
  hex(24),
].join('/');
const entropyValue = Buffer.from(Array.from({ length: 32 }, (_, i) => i * 7)).toString('base64');

interface Sample {
  id: string;
  positive: string;
  negative: string;
  value?: string;
}
const cases: Sample[] = [
  ...['AKIA', 'ASIA'].map((prefix) => ({
    id: 'awsId',
    positive: prefix + hex(16).toUpperCase(),
    negative: prefix + hex(15).toUpperCase(),
  })),
  {
    id: 'awsSecret',
    positive: 'AWS_SECRET_ACCESS_KEY=' + aws,
    negative: 'checksum=' + aws,
    value: aws,
  },
  { id: 'gcpKey', positive: 'AIza' + hex(35), negative: 'AIza' + hex(36) },
  {
    id: 'gcpPrivate',
    positive: JSON.stringify({ type: 'service_account', private_key: pem }),
    negative: JSON.stringify({ private_key: '<redacted>' }),
    value: JSON.stringify(pem).slice(1, -1),
  },
  {
    id: 'azureStorage',
    positive:
      'DefaultEndpointsProtocol=https;AccountName=demo;AccountKey=' +
      account +
      ';EndpointSuffix=core.windows.net',
    negative: 'AccountKey=' + hex(8),
    value: account,
  },
  {
    id: 'azureSas',
    positive: 'https://storage.invalid/blob?sv=2024-01-01&sp=r&sig=' + signature,
    negative: '?sig=' + signature,
    value: signature,
  },
  {
    id: 'azureSas',
    positive: 'sig=' + signature + '&sv=2024-01-01',
    negative: 'sig=' + signature,
    value: signature,
  },
  ...github.map((positive) => ({ id: 'github', positive, negative: 'ghp_' + hex(35) })),
  { id: 'gitlab', positive: 'glpat-' + hex(20), negative: 'glpat-' + hex(19) },
  {
    id: 'slackToken',
    positive: 'xoxb-' + ['123456789012', '123456789012', hex(24)].join('-'),
    negative: 'xoxb-short',
  },
  {
    id: 'slackWebhook',
    positive: webhook,
    negative: webhook.replace('hooks.slack.com', 'example.invalid'),
  },
  ...['sk_live_', 'rk_live_'].map((prefix) => ({
    id: 'stripe',
    positive: prefix + hex(24),
    negative: 'pk_live_' + hex(24),
  })),
  { id: 'jwt', positive: jwt, negative: ['ey' + hex(12), hex(10), hex(14)].join('.') },
  { id: 'pem', positive: pem, negative: pem.replaceAll('PRIVATE', 'PUBLIC') },
  {
    id: 'url',
    positive: 'ftp://user:' + urlPass + '@example.invalid/a',
    negative: 'ftp://user@example.invalid/path',
    value: urlPass,
  },
  {
    id: 'jdbc',
    positive: 'jdbc:postgresql://db/app?user=name&password=' + urlPass + '&ssl=true',
    negative: 'jdbc:postgresql://db/app?ssl=true',
    value: urlPass,
  },
  {
    id: 'jdbc',
    positive: 'jdbc:sqlserver://db;password=' + urlPass + ';encrypt=true',
    negative: 'jdbc:sqlserver://db;encrypt=true',
    value: urlPass,
  },
  ...[
    'spring.datasource.password=',
    'export PASSWD=',
    'pwd: ',
    'secret=',
    'auth.token: ',
    'API-KEY=',
    'API_KEY=',
  ].map((key) => ({
    id: 'assignment',
    positive: key + urlPass,
    negative: key + 'changeme',
    value: urlPass,
  })),
  {
    id: 'assignment',
    positive: JSON.stringify({ config: { password: 'two ' + urlPass } }),
    negative: JSON.stringify({ example: urlPass }),
    value: 'two ' + urlPass,
  },
  {
    id: 'entropy',
    positive: 'signing_key=' + entropyValue,
    negative: 'signing_key=' + 'a'.repeat(40),
    value: entropyValue,
  },
];

describe('secret rules', () => {
  it('covers every registered rule', () => {
    expect(new Set(cases.map((sample) => sample.id))).toEqual(
      new Set(rules.map((rule) => rule.id)),
    );
  });

  it.each(cases)(
    'each rule detects its positive samples and none of the negatives ($id)',
    ({ id, positive, negative, value }) => {
      const findings = scanSecrets(positive);
      expect(findings.map((f) => f.ruleId)).toEqual([id]);
      expect(positive.slice(findings[0].start, findings[0].end)).toBe(value ?? positive);
      expect(scanSecrets(negative)).toEqual([]);
    },
  );
});
