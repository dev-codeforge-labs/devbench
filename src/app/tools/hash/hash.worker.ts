import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { processInput } from './hash-input';

defineWorkerHandler(processInput);
