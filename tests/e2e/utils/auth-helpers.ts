import { Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface TestUser {
  id: number;
  email: string;
  password: string;
  role: string;
  companyId: number;
}

export interface TestClient {
  id: number;
  email: string;
  magicLinkToken: string;
  companyId: number;
}

// Test user credentials for different roles
export const TEST_USERS = {
  admin: {
    email: 'admin@testcompany.com',
    password: 'TestPass123!',
    role: 'OWNER'
  },
  estimator: {
    email: 'estimator@testcompany.com',
    password: 'TestPass123!',
    role: 'ESTIMATOR'
  },
  foreman: {
    email: 'foreman@testcompany.com',
    password: 'TestPass123!',
    role: 'FOREMAN'
  },
  crew: {
    email: 'crew@testcompany.com',
    password: 'TestPass123!',
    role: 'CREW'
  }
};

export const TEST_CLIENT = {
  email: 'client@testcompany.com',
  magicLinkToken: 'test-magic-link-token'
};

/**
 * Authenticates a user by logging into the application
 */
export async function loginAs(page: Page, userType: keyof typeof TEST_USERS): Promise<void> {
  const user = TEST_USERS[userType];

  await page.goto('/auth/signin');
  await page.fill('input[name="email"]', user.email);
  await page.fill('input[name="password"]', user.password);
  await page.click('button[type="submit"]');

  // Wait for successful login and redirect
  await page.waitForURL('**/dashboard', { timeout: 10000 });
}

/**
 * Logs out the current user
 */
export async function logout(page: Page): Promise<void> {
  // Click logout button (adjust selector based on your UI)
  await page.click('[data-testid="logout-button"]');
  await page.waitForURL('**/auth/signin');
}

/**
 * Authenticates a client using magic link
 */
export async function loginAsClient(page: Page): Promise<void> {
  const client = TEST_CLIENT;

  // Simulate magic link authentication
  await page.goto(`/client/auth/verify?token=${client.magicLinkToken}`);
  await page.waitForURL('**/client/dashboard');
}

/**
 * Gets user data from database for verification
 */
export async function getUserFromDB(email: string): Promise<TestUser | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      password: true,
      role: true,
      companyId: true
    }
  });

  return user as TestUser | null;
}

/**
 * Gets client data from database for verification
 */
export async function getClientFromDB(email: string): Promise<TestClient | null> {
  const client = await prisma.client.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      magicLinkToken: true,
      companyId: true
    }
  });

  return client as TestClient | null;
}

/**
 * Creates a test session for API testing
 */
export async function createTestSession(userType: keyof typeof TEST_USERS): Promise<string> {
  const user = TEST_USERS[userType];
  const dbUser = await getUserFromDB(user.email);

  if (!dbUser) {
    throw new Error(`Test user ${user.email} not found in database`);
  }

  // In a real implementation, you'd create a proper session
  // For now, return a mock session token
  return `test-session-${dbUser.id}`;
}

/**
 * Verifies that the current user has the expected role/company context
 */
export async function verifyUserContext(page: Page, expectedUser: TestUser): Promise<void> {
  // Check if user-specific elements are visible
  const userInfo = page.locator('[data-testid="user-info"]');
  await userInfo.waitFor({ state: 'visible' });

  // Verify company context (multi-tenant security)
  const companyId = await page.getAttribute('[data-testid="company-context"]', 'data-company-id');
  if (companyId && parseInt(companyId) !== expectedUser.companyId) {
    throw new Error(`User is in wrong company context. Expected: ${expectedUser.companyId}, Got: ${companyId}`);
  }
}

/**
 * Switches between different test companies (for multi-tenant testing)
 */
export async function switchCompany(page: Page, companyId: number): Promise<void> {
  await page.click('[data-testid="company-switcher"]');
  await page.click(`[data-company-id="${companyId}"]`);
  await page.waitForURL('**/dashboard');
}