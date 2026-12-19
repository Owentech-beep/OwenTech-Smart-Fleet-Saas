// Runs before each test file: application code connects as app_rw, like the web app does.
import { inject } from 'vitest';

process.env.DATABASE_URL = inject('appUrl');
process.env.WORKER_DATABASE_URL = inject('workerUrl');
