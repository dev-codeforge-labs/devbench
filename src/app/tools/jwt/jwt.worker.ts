import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { inspectInput } from './jwt-input';

defineWorkerHandler(inspectInput);
