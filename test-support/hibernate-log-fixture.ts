import { readFileSync } from 'node:fs';
import { parseHibernateLog } from '../src/app/tools/hibernate-log/engine/parse';

export function fixture(name: string) {
  return parseHibernateLog(readFileSync('fixtures/hibernate-log/' + name + '.log', 'utf8'));
}
