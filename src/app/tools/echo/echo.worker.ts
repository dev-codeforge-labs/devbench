import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { echoInput } from './echo-input';

defineWorkerHandler(echoInput);
