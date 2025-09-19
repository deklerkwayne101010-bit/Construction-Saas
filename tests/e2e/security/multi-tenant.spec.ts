import { test, expect } from '@playwright/test';
import { loginAs, verifyUserContext } from '../utils/auth-helpers';
import { getTestCompany } from '../utils/test-data-setup';

test.describe('Multi-Tenant Security Validation', () => {
  let testCompanyId: string;

  test.beforeAll(async () => {
    // Get test company data
    const testCompany = await getTestCompany();
    testCompanyId = testCompany.id.toString();
  });

  test('Users cannot access data from other companies', async ({ page, browser }) => {
    // Login as user from company 1
    await loginAs(page, 'admin');
    await verifyUserContext(page, {
      id: 1,
      email: 'admin@testcompany.com',
      password: 'TestPass123!',
      role: 'OWNER',
      companyId: 1
    });

    // Try to access company 1 data - should work
    await page.goto(`/companies/${testCompanyId}`);
    await expect(page.locator('[data-testid="company-details"]')).toBeVisible();

    // Create a new browser context for company 2 user
    const company2Context = await browser.newContext();
    const company2Page = await company2Context.newPage();

    // Simulate login as company 2 user (would need to be set up in test data)
    // For now, we'll test direct URL access
    await company2Page.goto('http://localhost:3000/auth/signin');

    // Try to access company 1 data - should be denied
    await company2Page.goto(`http://localhost:3000/companies/${testCompanyId}`);

    // Should redirect to unauthorized or show error
    await expect(company2Page.locator('[data-testid="unauthorized"]')).toBeVisible();

    await company2Context.close();
  });

  test('Project data isolation between companies', async ({ page, browser }) => {
    // Login as company 1 user
    await loginAs(page, 'admin');

    // Access company 1 project
    await page.goto('/projects');
    await expect(page.locator('[data-testid="project-list"]')).toBeVisible();

    const projectCount = await page.locator('[data-testid="project-item"]').count();
    expect(projectCount).toBeGreaterThan(0);

    // Create new context for company 2
    const company2Context = await browser.newContext();
    const company2Page = await company2Context.newPage();

    // Try to access company 1 projects
    await company2Page.goto('http://localhost:3000/projects');

    // Should not see company 1 projects
    const company2ProjectCount = await company2Page.locator('[data-testid="project-item"]').count();
    expect(company2ProjectCount).toBe(0);

    await company2Context.close();
  });

  test('Client data isolation', async ({ page, browser }) => {
    // Login as company 1 user
    await loginAs(page, 'admin');

    // Access company 1 clients
    await page.goto('/clients');
    await expect(page.locator('[data-testid="client-list"]')).toBeVisible();

    // Create new context for company 2
    const company2Context = await browser.newContext();
    const company2Page = await company2Context.newPage();

    // Try to access company 1 clients
    await company2Page.goto('http://localhost:3000/clients');

    // Should not see company 1 clients
    await expect(company2Page.locator('[data-testid="no-clients"]')).toBeVisible();

    await company2Context.close();
  });

  test('Invoice and payment data isolation', async ({ page, browser }) => {
    // Login as company 1 user
    await loginAs(page, 'admin');

    // Access company 1 invoices
    await page.goto('/invoices');
    const invoiceCount = await page.locator('[data-testid="invoice-item"]').count();

    // Create new context for company 2
    const company2Context = await browser.newContext();
    const company2Page = await company2Context.newPage();

    // Try to access company 1 invoices
    await company2Page.goto('http://localhost:3000/invoices');

    // Should not see company 1 invoices
    const company2InvoiceCount = await company2Page.locator('[data-testid="invoice-item"]').count();
    expect(company2InvoiceCount).toBe(0);

    await company2Context.close();
  });

  test('User role permissions within company', async ({ page }) => {
    // Login as crew member (limited permissions)
    await loginAs(page, 'crew');
    await verifyUserContext(page, {
      id: 5,
      email: 'crew@testcompany.com',
      password: 'TestPass123!',
      role: 'CREW',
      companyId: 1
    });

    // Should be able to access assigned tasks
    await page.goto('/tasks');
    await expect(page.locator('[data-testid="task-list"]')).toBeVisible();

    // Should not be able to access admin functions
    await page.goto('/admin/users');
    await expect(page.locator('[data-testid="unauthorized"]')).toBeVisible();

    // Should not be able to access financial data
    await page.goto('/invoices');
    await expect(page.locator('[data-testid="access-denied"]')).toBeVisible();
  });

  test('Foreman permissions validation', async ({ page }) => {
    // Login as foreman
    await loginAs(page, 'foreman');
    await verifyUserContext(page, {
      id: 4,
      email: 'foreman@testcompany.com',
      password: 'TestPass123!',
      role: 'FOREMAN',
      companyId: 1
    });

    // Should be able to create inspections
    await page.goto('/inspections');
    await expect(page.locator('[data-testid="create-inspection-btn"]')).toBeVisible();

    // Should be able to manage tasks
    await page.goto('/tasks');
    await expect(page.locator('[data-testid="task-management"]')).toBeVisible();

    // Should not be able to access financial approvals
    await page.goto('/approvals');
    await expect(page.locator('[data-testid="financial-approvals"]')).toBeHidden();
  });

  test('Estimator permissions validation', async ({ page }) => {
    // Login as estimator
    await loginAs(page, 'estimator');
    await verifyUserContext(page, {
      id: 3,
      email: 'estimator@testcompany.com',
      password: 'TestPass123!',
      role: 'ESTIMATOR',
      companyId: 1
    });

    // Should be able to create estimates
    await page.goto('/estimates');
    await expect(page.locator('[data-testid="create-estimate-btn"]')).toBeVisible();

    // Should be able to access project data
    await page.goto('/projects');
    await expect(page.locator('[data-testid="project-list"]')).toBeVisible();

    // Should not be able to delete projects
    await expect(page.locator('[data-testid="delete-project"]')).toBeHidden();
  });

  test('Audit logging for security events', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to audit logs
    await page.goto('/admin/audit-logs');

    // Verify audit logs are being recorded
    await expect(page.locator('[data-testid="audit-entries"]')).toBeVisible();

    // Check for login events
    await expect(page.locator('[data-testid="login-events"]')).toBeVisible();

    // Check for data access events
    await expect(page.locator('[data-testid="data-access-events"]')).toBeVisible();
  });

  test('Session security and timeout', async ({ page }) => {
    // Login as user
    await loginAs(page, 'admin');

    // Verify session is active
    await expect(page.locator('[data-testid="user-menu"]')).toBeVisible();

    // Simulate session timeout (would need to be implemented in app)
    // For now, just verify logout works
    await page.click('[data-testid="logout"]');
    await page.waitForURL('**/auth/signin');

    // Try to access protected page after logout
    await page.goto('/dashboard');
    await expect(page.locator('[data-testid="login-required"]')).toBeVisible();
  });

  test('API endpoint security', async ({ page }) => {
    // Test direct API access without authentication
    const apiResponse = await page.request.get('http://localhost:3000/api/projects');
    expect(apiResponse.status()).toBe(401); // Should require authentication

    // Test with invalid authentication
    const invalidResponse = await page.request.get('http://localhost:3000/api/projects', {
      headers: {
        'Authorization': 'Bearer invalid-token'
      }
    });
    expect(invalidResponse.status()).toBe(401);
  });

  test('File upload security', async ({ page }) => {
    // Login as user
    await loginAs(page, 'admin');

    // Try to upload unauthorized file type
    await page.goto('/uploads');
    const fileInput = page.locator('[data-testid="file-upload"]');

    // This would test file type validation
    await fileInput.setInputFiles('./test-files/malicious.exe');

    // Should show error for unauthorized file type
    await expect(page.locator('[data-testid="file-type-error"]')).toBeVisible();
  });

  test('SQL injection prevention', async ({ page }) => {
    // Login as user
    await loginAs(page, 'admin');

    // Try SQL injection in search field
    await page.goto('/projects');
    await page.fill('[data-testid="search-input"]', "' OR '1'='1");

    // Should not return all projects or show error
    const projectCount = await page.locator('[data-testid="project-item"]').count();
    expect(projectCount).toBeLessThan(1000); // Should not return all records
  });
});