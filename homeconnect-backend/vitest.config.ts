import 'dotenv/config';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      FRONTEND_URL: 'http://localhost:5173',
      CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
      // A harmless local placeholder for unit tests. Database integration tests
      // require BOTH TEST_DATABASE_URL and RUN_DB_INTEGRATION_TESTS=true.
      DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/bookora_unit_tests',
      JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123456',
      BCRYPT_ROUNDS: '4',
      PAYSTACK_SECRET_KEY: 'sk_test_dummy_key_for_tests',
    },
    testTimeout: 10000,
    hookTimeout: 15000,
  },
});
