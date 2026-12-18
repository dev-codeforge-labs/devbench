import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { analyzeStackTraceInput } from './stack-trace-input';

defineWorkerHandler(analyzeStackTraceInput);
