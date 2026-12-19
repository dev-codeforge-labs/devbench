import { redact, scanSecrets, type Mask } from '../../core/secrets/scan';
import type { EngineContext } from '../../core/worker/protocol';
import { readFileText } from '../../core/worker/read-file';

export interface ScanRequest {
  input: File | string;
  mask: Mask;
}

export async function scanInput({ input, mask }: ScanRequest, context: EngineContext) {
  const text = typeof input === 'string' ? input : await readFileText(input, context);
  const findings = scanSecrets(text, context.onProgress);
  return { findings, output: redact(text, findings, mask) };
}

export type ScanResult = Awaited<ReturnType<typeof scanInput>>;
