// Runs before each test file: application code connects as app_rw, like the web app does.
import { inject } from 'vitest';

process.env.DATABASE_URL = inject('appUrl');
process.env.WORKER_DATABASE_URL = inject('workerUrl');
process.env.AUTH_ENCRYPTION_KEY = inject('authKey');

// Close the data layer's pool after each file, so nothing keeps the test process alive.
import { afterAll } from 'vitest';
import { closeDatabase } from '@/server/data';
afterAll(() => closeDatabase());
