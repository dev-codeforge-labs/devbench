import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { processInput } from './json-yaml-input';

defineWorkerHandler(processInput);
