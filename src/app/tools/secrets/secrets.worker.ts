import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { scanInput } from './secrets-input';

defineWorkerHandler(scanInput);
