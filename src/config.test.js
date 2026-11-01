import { expect, it } from 'vitest';
import { readFrontendConfig } from './config.js';

const env = {
  VITE_API_URL: 'http://localhost:3001',
  VITE_FIREBASE_API_KEY: 'public-web-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'test-project',
  VITE_FIREBASE_APP_ID: 'test-app',
};

it('reports missing configuration and rejects insecure production API URLs', () => {
  expect(readFrontendConfig({}).error).toContain('VITE_FIREBASE_API_KEY');
  expect(readFrontendConfig({ ...env, PROD: true }).error).toContain('HTTPS');
  expect(readFrontendConfig({ ...env, VITE_API_URL: 'https://api.example/api' }).error).toContain('without a path');
  expect(readFrontendConfig(env).apiUrl).toBe('http://localhost:3001');
});
