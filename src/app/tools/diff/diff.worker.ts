import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { processDiff } from './diff-input';

defineWorkerHandler(processDiff);
