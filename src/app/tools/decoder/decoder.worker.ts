import { defineWorkerHandler } from '../../core/worker/define-worker-handler';
import { decodeInput } from './decoder-input';
defineWorkerHandler(decodeInput);
