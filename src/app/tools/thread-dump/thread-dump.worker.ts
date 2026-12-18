import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { createThreadDumpPipeline } from './thread-dump-input';

defineWorkerHandler(createThreadDumpPipeline());
