import { parse } from 'yaml';
import { readFileSync } from 'node:fs';
for (const file of ['.github/workflows/ci.yml', '.github/workflows/pages.yml']) {
  const workflow = parse(readFileSync(file, 'utf8'));
  if (!workflow.jobs || !workflow.permissions) throw new Error(`${file}: missing jobs or permissions`);
  for (const job of Object.values(workflow.jobs)) {
    if (!job.steps) throw new Error(`${file}: job missing steps`);
    for (const step of job.steps) if (step.uses && !/@v\d+$/.test(step.uses)) throw new Error(`${file}: action not pinned to major: ${step.uses}`);
  }
}
const pages=parse(readFileSync('.github/workflows/pages.yml','utf8'));
if (pages.jobs.deploy.permissions.pages !== 'write' || pages.jobs.deploy.permissions['id-token'] !== 'write') throw new Error('Pages deployment permissions mismatch');
console.log('Workflow YAML and required structure are valid.');
