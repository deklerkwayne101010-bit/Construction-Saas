import { chromium, FullConfig } from '@playwright/test';
import { setupTestData } from './utils/test-data-setup';

async function globalSetup(config: FullConfig) {
  console.log('Setting up test environment...');

  // Setup test database with seeded data
  await setupTestData();

  console.log('Test environment setup complete.');
}

export default globalSetup;