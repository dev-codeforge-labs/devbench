import { expect, it } from 'vitest';
import { effective, readConfig } from './effective';

it('profile documents override base in declared order', () => {
  const files = [
    readConfig('application-prod.properties', 'server.port=7070'),
    readConfig(
      'application.yml',
      'server.port: 80\n---\nspring.profiles: dev\nserver.port: 81\n---\nspring.config.activate.on-profile: "dev & !cloud"\nserver.port: 82',
    ),
    readConfig('application-dev.properties', 'feature.enabled=true'),
  ];
  expect(effective(files, []).get('server.port')).toBe('80');
  expect(effective(files, ['dev']).get('server.port')).toBe('82');
  expect(effective(files, ['dev', 'cloud']).get('server.port')).toBe('81');
  expect(effective(files, ['dev', 'prod']).get('server.port')).toBe('7070');
  expect(effective(files, ['dev']).get('feature.enabled')).toBe('true');
});
