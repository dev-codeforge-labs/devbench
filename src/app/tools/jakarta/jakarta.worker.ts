import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { processJakarta } from './jakarta-input';

defineWorkerHandler(processJakarta);
