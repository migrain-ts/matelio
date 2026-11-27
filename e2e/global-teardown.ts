import { getWorker } from './global-setup';

export default function globalTeardown() {
  getWorker()?.kill('SIGTERM');
}
