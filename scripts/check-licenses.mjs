import { execFileSync, execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platform } from 'node:os';
const require = createRequire(import.meta.url);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const allowed = new Set(['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','0BSD']);
export function isAllowed(license) {
  if (typeof license !== 'string' || !license.trim()) return false;
  return license.trim().split(/\s+OR\s+/i).some((alt) => alt.replace(/[()]/g,'').split(/\s+AND\s+/i).every((id) => allowed.has(id.trim())));
}
function collect(tree, result=[]) {
  for (const [name,node] of Object.entries(tree.dependencies ?? {})) {
    const path = node.path ?? join(root,'node_modules',...name.split('/'));
    let license=node.license;
    try { license=JSON.parse(readFileSync(join(path,'package.json'),'utf8')).license ?? license; } catch { /* optional peer may not be installed */ }
    let resolvedVersion = node.version;
    if (!resolvedVersion) { try { const packagePath = require.resolve(`${name}/package.json`, { paths: [root] }); const pkg=JSON.parse(readFileSync(packagePath,'utf8')); resolvedVersion=pkg.version; license=pkg.license ?? license; } catch { /* npm metadata lacks this optional peer */ } }
    if (resolvedVersion) result.push({name,version:resolvedVersion,license}); collect(node,result);
  }
  return result;
}
export function checkProductionLicenses(tree) { return collect(tree).filter(({license}) => !isAllowed(license)); }
function main() {
  let tree;
  try { tree=JSON.parse((platform() === 'win32' ? execSync('npm.cmd ls --omit=dev --all --long --json',{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}) : execFileSync('npm',['ls','--omit=dev','--all','--long','--json'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}))); }
  catch(error) { if (!error.stdout) { console.error(`Unable to inspect production dependencies: ${error.message}`); process.exitCode=1; return; } tree=JSON.parse(error.stdout.toString()); }
  const rejected=checkProductionLicenses(tree);
  // Angular bundles the MIT browser library. Its CLI dependency is build-time only.
  const yaml=JSON.parse(readFileSync(require.resolve('js-yaml/package.json'),'utf8'));
  if (!isAllowed(yaml.license)) rejected.push(yaml);
  if (rejected.length) { console.error('Disallowed or unknown production dependency licences:'); for (const x of rejected) console.error(`  ${x.name}@${x.version}: ${x.license ?? 'unknown'}`); process.exitCode=1; }
  else console.log('All production dependency licences are allowed.');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();






