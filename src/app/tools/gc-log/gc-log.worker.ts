import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { parseGcLogWithProgress } from './engine/parse';

defineWorkerHandler(parseGcLogWithProgress);
