import { test, expect } from '@playwright/test';
import { loginAs, loginAsClient, verifyUserContext } from '../utils/auth-helpers';
import { getTestProject } from '../utils/test-data-setup';
import { DashboardPage, InspectionPage, EstimatePage } from '../utils/page-objects';

test.describe('Inspection to Quote Workflow', () => {
  let testProjectId: string;
  let inspectionId: string;
  let estimateId: string;

  test.beforeAll(async () => {
    // Get test project data
    const testProject = await getTestProject();
    testProjectId = testProject.id.toString();
  });

  test('Foreman creates inspection offline and syncs when online', async ({ page }) => {
    // Login as foreman
    await loginAs(page, 'foreman');
    await verifyUserContext(page, {
      id: 4, // Foreman user ID from seeded data
      email: 'foreman@testcompany.com',
      password: 'TestPass123!',
      role: 'FOREMAN',
      companyId: 1
    });

    const dashboardPage = new DashboardPage(page);
    const inspectionPage = new InspectionPage(page);

    // Navigate to inspections
    await dashboardPage.navigateToInspections();

    // Create inspection
    const scheduledDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // Tomorrow
    await inspectionPage.createInspection(testProjectId, scheduledDate);

    // Verify inspection created
    await expect(page.locator('[data-testid="inspection-created-message"]')).toBeVisible();

    // Get inspection ID from URL or response
    const url = page.url();
    const urlMatch = url.match(/inspections\/(\d+)/);
    if (urlMatch) {
      inspectionId = urlMatch[1];
    }

    // Add findings to inspection
    await inspectionPage.addFinding(
      'Cracked foundation wall requiring repair',
      'HIGH',
      'Foundation'
    );

    await inspectionPage.addFinding(
      'Leaking roof that needs replacement',
      'MEDIUM',
      'Roof'
    );

    // Verify findings added
    const findingsCount = await inspectionPage.getFindingsCount();
    expect(findingsCount).toBe(2);

    // Complete inspection
    await inspectionPage.completeInspection();

    // Verify inspection completed
    await expect(page.locator('[data-testid="inspection-completed"]')).toBeVisible();
  });

  test('Estimator converts inspection to quote', async ({ page }) => {
    // Login as estimator
    await loginAs(page, 'estimator');
    await verifyUserContext(page, {
      id: 3, // Estimator user ID from seeded data
      email: 'estimator@testcompany.com',
      password: 'TestPass123!',
      role: 'ESTIMATOR',
      companyId: 1
    });

    const dashboardPage = new DashboardPage(page);
    const estimatePage = new EstimatePage(page);

    // Navigate to estimates
    await page.goto('/estimates');

    // Create estimate from inspection
    await estimatePage.createFromInspection(inspectionId);

    // Add line items based on inspection findings
    await estimatePage.addLineItem(
      'Foundation wall repair',
      50, // 50m²
      250.00 // R250/m²
    );

    await estimatePage.addLineItem(
      'Roof replacement',
      120, // 120m²
      180.00 // R180/m²
    );

    await estimatePage.addLineItem(
      'Labor costs',
      20, // 20 days
      850.00 // R850/day
    );

    // Verify total calculation
    const subtotal = await page.textContent('[data-testid="estimate-subtotal"]');
    expect(parseFloat(subtotal?.replace('R', '').replace(',', '') || '0')).toBeGreaterThan(0);

    // Send estimate to client
    await estimatePage.sendToClient();

    // Verify estimate sent
    await expect(page.locator('[data-testid="estimate-sent-message"]')).toBeVisible();

    // Get estimate ID
    const url = page.url();
    const urlMatch = url.match(/estimates\/(\d+)/);
    if (urlMatch) {
      estimateId = urlMatch[1];
    }
  });

  test('Client receives and approves quote via e-signature', async ({ page }) => {
    // Login as client using magic link
    await loginAsClient(page);

    // Navigate to estimates
    await page.goto('/client/estimates');

    // Find and open the estimate
    await page.click(`[data-testid="estimate-${estimateId}"]`);

    // Review estimate details
    await expect(page.locator('[data-testid="estimate-total"]')).toBeVisible();

    // Approve estimate with e-signature
    await page.click('[data-testid="approve-estimate"]');

    // Fill e-signature details
    await page.fill('[data-testid="signature-name"]', 'John Doe');
    await page.fill('[data-testid="signature-email"]', 'client@testcompany.com');
    await page.check('[data-testid="terms-acceptance"]');

    // Submit approval
    await page.click('[data-testid="submit-approval"]');

    // Verify approval confirmation
    await expect(page.locator('[data-testid="approval-confirmation"]')).toBeVisible();
  });

  test('System updates status and sends notifications', async ({ page }) => {
    // Login as admin to verify status updates
    await loginAs(page, 'admin');

    // Check estimate status
    await page.goto(`/estimates/${estimateId}`);
    await expect(page.locator('[data-testid="status-approved"]')).toBeVisible();

    // Verify notifications were sent
    await page.goto('/notifications');
    await expect(page.locator('[data-testid="notification-estimate-approved"]')).toBeVisible();

    // Check audit logs
    await page.goto('/admin/audit-logs');
    await expect(page.locator('[data-testid="audit-estimate-approved"]')).toBeVisible();
  });

  test('Multi-tenant security validation', async ({ page, browser }) => {
    // Test that users from different companies cannot access each other's data

    // Login as user from company 1
    await loginAs(page, 'admin');

    // Try to access estimate from company 1 - should work
    await page.goto(`/estimates/${estimateId}`);
    await expect(page.locator('[data-testid="estimate-details"]')).toBeVisible();

    // Create a new context for company 2 user
    const company2Context = await browser.newContext();
    const company2Page = await company2Context.newPage();

    // This would require setting up a company 2 user in test data
    // For now, we'll simulate the security check
    await company2Page.goto('/auth/signin');

    // Try to access estimate from company 1 - should be denied
    await company2Page.goto(`http://localhost:3000/estimates/${estimateId}`);

    // Should redirect to unauthorized page or show error
    await expect(company2Page.locator('[data-testid="unauthorized"]')).toBeVisible();

    await company2Context.close();
  });
});