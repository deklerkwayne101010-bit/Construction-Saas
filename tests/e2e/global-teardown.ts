import { cleanupTestData } from './utils/test-data-setup';

async function globalTeardown() {
  console.log('Cleaning up test environment...');

  // Clean up test database
  await cleanupTestData();

  console.log('Test environment cleanup complete.');
}

export default globalTeardown;