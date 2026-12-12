import { readFileSync } from 'node:fs';
const workflows = {
  ci: readFileSync('.github/workflows/ci.yml', 'utf8'),
  pages: readFileSync('.github/workflows/pages.yml', 'utf8'),
};
const expect = (condition, message) => { if (!condition) throw new Error(message); };
for (const [name, source] of Object.entries(workflows)) {
  expect(/^name:\s*.+$/m.test(source), `${name}.yml: missing name`);
  expect(/^on:\s*$/m.test(source), `${name}.yml: missing triggers`);
  expect(/^jobs:\s*$/m.test(source), `${name}.yml: missing jobs`);
  expect(/^permissions:\s*$/m.test(source), `${name}.yml: missing permissions`);
  const actionRefs = [...source.matchAll(/^\s+- uses:\s*([^\s]+)\s*$/gm)].map((match) => match[1]);
  expect(actionRefs.length > 0, `${name}.yml: missing actions`);
  for (const action of actionRefs) expect(/@v\d+$/.test(action), `${name}.yml: action not pinned to major: ${action}`);
}
const ci = workflows.ci;
for (const command of ['npm ci', 'npm run lint', 'npm run test:ci', 'npm run check:licenses', 'npm run build', 'playwright install', 'npm run e2e']) {
  expect(ci.includes(command), `ci.yml: missing ${command}`);
}
expect(ci.includes('actions/upload-artifact@'), 'ci.yml: missing report upload');
const pages = workflows.pages;
for (const token of ['branches: [main]', 'workflow_dispatch:', 'npm run build -- --base-href ./', '404.html', '.nojekyll', 'actions/upload-pages-artifact@', 'actions/deploy-pages@', 'pages: write', 'id-token: write']) {
  expect(pages.includes(token), `pages.yml: missing ${token}`);
}
expect(!/^\s+pages: write/m.test(ci) && !/^\s+id-token: write/m.test(ci), 'ci.yml: must not request Pages deployment permissions');
console.log('Workflow YAML indentation and required structure are valid.');
