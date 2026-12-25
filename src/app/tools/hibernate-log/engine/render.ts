const numeric = /^(?:TINYINT|SMALLINT|INTEGER|BIGINT|FLOAT|REAL|DOUBLE|NUMERIC|DECIMAL)$/i;
const binary = /^(?:BINARY|VARBINARY|LONGVARBINARY|BLOB)$/i;
const numberLiteral = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function renderValue(type: string, value: string): string {
  if (value === 'null' || value === 'NULL') return 'NULL';
  if (numeric.test(type) && numberLiteral.test(value)) return value;
  if (/^(?:BOOLEAN|BIT)$/i.test(type) && /^(?:true|false|[01])$/i.test(value)) return value;
  if (binary.test(type)) {
    const bytes = /^\[\s*(-?\d+(?:\s*,\s*-?\d+)*)?\s*\]$/.exec(value);
    const hex = bytes
      ? (bytes[1]?.split(',') ?? [])
          .map((byte) => (Number(byte) & 255).toString(16).padStart(2, '0'))
          .join('')
      : /^(?:0x)?((?:[\da-f]{2})+)$/i.exec(value)?.[1];
    if (hex !== undefined)
      return "X'" + hex.slice(0, 64) + "'" + (hex.length > 64 ? ' /* … */' : '');
  }
  return "'" + value.replaceAll("'", "''") + "'";
}

export function renderUntyped(value: string): string {
  return renderValue(numberLiteral.test(value) ? 'NUMERIC' : 'BOOLEAN', value);
}

// Keep strings, quoted identifiers and comments intact, including their question marks.
const sqlToken =
  /--[^\r\n]*|\/\*[\s\S]*?\*\/|\$(\w*)\$[\s\S]*?\$\1\$|(?:[bnx])?'(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*\]|\?|[a-z_]\w*|\d+(?:\.\d+)?(?:e[+-]?\d+)?|\S/gi;

export function inlineParameters(sql: string, parameters: ReadonlyMap<number, string>): string {
  let position = 0;
  let end = 0;
  let result = '';
  for (const match of sql.matchAll(sqlToken)) {
    if (match[0] !== '?') continue;
    result += sql.slice(end, match.index) + (parameters.get(++position) ?? '?');
    end = match.index + 1;
  }
  return result + sql.slice(end);
}

export function placeholderCount(sql: string): number {
  let count = 0;
  for (const [token] of sql.matchAll(sqlToken)) if (token === '?') count++;
  return count;
}

export function normalizeSql(sql: string): string {
  return Array.from(sql.matchAll(sqlToken), ([token]) => token)
    .filter((token) => !token.startsWith('--') && !token.startsWith('/*') && token !== ';')
    .map((token) => (/^[a-z_]\w*$/i.test(token) ? token.toLowerCase() : token))
    .join(' ');
}
