import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { readFileText } from '../../core/worker/read-file';
import type { JavaVersion } from './engine/calculator';
import { lintCommand, type LintResult } from './engine/lint';

export interface LintRequest {
  source: string | File;
  java: JavaVersion;
}

defineWorkerHandler<LintRequest, LintResult>(async ({ source, java }, { signal, onProgress }) => {
  const command = typeof source === 'string' ? source : await readFileText(source, { signal });
  onProgress(0.5);
  return lintCommand(command, java);
});
