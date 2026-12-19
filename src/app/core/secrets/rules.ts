export type Severity = 'high' | 'medium';

interface Rule {
  id: string;
  titleKey: string;
  severity: Severity;
  regex: RegExp;
  validate?: (value: string, match: RegExpExecArray) => boolean;
}

export function entropy(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values()) {
    const probability = count / value.length;
    bits -= probability * Math.log2(probability);
  }
  return bits;
}

export function isPlaceholder(value: string): boolean {
  return (
    /^(?:changeme|<redacted>|\[redacted\]|x{3,}|\*{3,})$/i.test(value) ||
    /^\$\{(?:[^{}]|\$\{[^{}]*\})*\}$/.test(value)
  );
}

function rule(
  id: string,
  regex: RegExp,
  validate?: Rule['validate'],
  severity: Severity = 'high',
): Rule {
  return { id, titleKey: 'secretRules.' + id, severity, regex, validate };
}

// Anchor bare names to configuration lines. JSON members can also start after a comma or brace.
function assignment(name: string): RegExp {
  const start = '(?:^(?<indent>[\\t ]*)(?:export[\\t ]+)?|(?<=[{,])[\\t ]*(?=["\']))';
  const key = '(?<quote>["\']?)(?:' + name + ')\\k<quote>[\\t ]*(?<separator>[:=])[\\t ]*';
  // YAML literal and folded scalars continue on more deeply indented lines.
  const block =
    '(?<block>[|>][+\\-1-9]{0,2}[\\t ]*(?:#[^\\r\\n]*)?(?:(?:\\r\\n|[\\r\\n])(?:[\\t ]*(?=[\\r\\n])|\\k<indent>[\\t ]+[^\\r\\n]*))+)';
  const quoted = /"(?<double>(?:\\[\s\S]|[^"\\])*)"|'(?<single>(?:''|[^'])*)'/;
  const bare = /(?<bare>[^\s"'][^\r\n]*?)(?=[\t ]+#|[\t ]*$)/;
  return new RegExp(
    start + key + '(?:' + block + '|' + quoted.source + '|' + bare.source + ')',
    'dgim',
  );
}

const prefix = '(?:[\\w.-]*[_.-])?';
const keyNames = prefix + '(?:password|passwd|pwd|secret|token|api[_-]?key)';
const entropyNames =
  prefix +
  '(?:api[_-]?key|token|secret|credential|signing[_-]?key|access[_-]?key|client[_-]?key|key)';

function jwt(value: string): boolean {
  try {
    const [header, claims] = value
      .split('.')
      .slice(0, 2)
      .map((part) => JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))));
    return (
      typeof header?.alg === 'string' &&
      claims !== null &&
      typeof claims === 'object' &&
      !Array.isArray(claims)
    );
  } catch {
    return false;
  }
}

export const rules: readonly Rule[] = [
  rule('awsId', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/dg),
  rule('awsSecret', assignment('(?:aws[_.-]?)?secret[_.-]?access[_.-]?key'), (value) =>
    /^[A-Za-z0-9/+]{40}$/.test(value),
  ),
  rule('gcpKey', /(?<![\w-])AIza[\w-]{35}(?![\w-])/dg),
  rule('gcpPrivate', assignment('private_key'), (value) =>
    /^-----BEGIN (?:RSA |EC |ENCRYPTED )?PRIVATE KEY-----/.test(value),
  ),
  rule(
    'azureStorage',
    /\bAccountKey[\t ]*=[\t ]*(?<value>[A-Za-z0-9+/]{86}==)(?![A-Za-z0-9+/=])/dgi,
  ),
  rule(
    'azureSas',
    /(?:[?&]|^)(?:amp;)?sig=(?<value>(?:%[0-9A-Fa-f]{2}|[A-Za-z0-9+/_=-])+)/dgm,
    (value, match) => {
      const start = match.index;
      const before =
        match.input
          .slice(Math.max(0, start - 2048), start)
          .split(/[\s"'<>]/)
          .pop() ?? '';
      const after = match.input
        .slice(start + match[0].length, start + match[0].length + 2048)
        .split(/[\s"'<>]/)[0];
      return /(?:^|[?&])(?:sv|se|sp|sr|ss)=/i.test(before + after) && value.length >= 20;
    },
  ),
  rule('github', /(?<!\w)(?:gh[pos]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{22,255})(?!\w)/dg),
  rule('gitlab', /\bglpat-[\w-]{20,255}(?![\w-])/dg),
  rule('slackToken', /\bxox[baprs]-(?:[A-Za-z0-9]+-)+[A-Za-z0-9]{10,}(?![\w-])/dg),
  rule(
    'slackWebhook',
    /https:\/\/hooks\.slack(?:-gov)?\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{20,}(?![\w-])/dg,
  ),
  rule('stripe', /\b[rs]k_live_[A-Za-z0-9]{16,255}(?!\w)/dg),
  rule('jwt', /(?<![\w-])ey[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*(?![\w-])/dg, jwt),
  rule(
    'pem',
    /-----BEGIN (?<kind>(?:[A-Z0-9]+ )*PRIVATE KEY)-----(?:(?!-----BEGIN)[\s\S])*?-----END \k<kind>-----/dg,
  ),
  rule(
    'url',
    /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s/:@?#"']+:(?<value>[^\s/@?#"']+)@[^\s/@?#"']+/dgi,
  ),
  rule('jdbc', /\bjdbc:[^\s"'<>]*?[?;&]password=(?<value>\{(?:\}\}|[^}])*\}|[^;&\s"'#]+)/dgi),
  rule(
    'entropy',
    assignment(entropyNames),
    (value) =>
      value.length >= 20 &&
      /^[\w+/=.-]+$/.test(value) &&
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) &&
      entropy(value) >= 3.5,
    'medium',
  ),
  rule(
    'assignment',
    assignment(keyNames),
    (value, match) => {
      // A bare TypeScript parameter declaration has no assigned value.
      return !(
        match.groups?.['bare'] &&
        /^\s*[\w.-]+\s*:\s*(?:string|number|boolean|unknown),$/.test(match[0])
      );
    },
    'medium',
  ),
];
