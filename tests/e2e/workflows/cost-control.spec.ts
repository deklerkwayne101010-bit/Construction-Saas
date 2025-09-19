import { test, expect } from '@playwright/test';
import { loginAs, verifyUserContext } from '../utils/auth-helpers';
import { getTestProject } from '../utils/test-data-setup';
import { DashboardPage, PurchaseOrderPage } from '../utils/page-objects';

test.describe('Cost Control Workflow', () => {
  let testProjectId: string;
  let purchaseOrderId: string;
  let materialId: string;
  let supplierId: string;

  test.beforeAll(async () => {
    // Get test project data
    const testProject = await getTestProject();
    testProjectId = testProject.id.toString();
    materialId = '1'; // Test material ID from seeded data
    supplierId = '1'; // Test supplier ID from seeded data
  });

  test('Operations raises purchase order for materials', async ({ page }) => {
    // Login as admin (operations)
    await loginAs(page, 'admin');
    await verifyUserContext(page, {
      id: 1, // Admin user ID from seeded data
      email: 'admin@testcompany.com',
      password: 'TestPass123!',
      role: 'OWNER',
      companyId: 1
    });

    const dashboardPage = new DashboardPage(page);
    const poPage = new PurchaseOrderPage(page);

    // Navigate to purchase orders
    await page.goto('/purchase-orders');

    // Create purchase order
    await poPage.createPurchaseOrder(supplierId, testProjectId);

    // Add items to PO
    await poPage.addItem(materialId, 100, 95.00); // 100 units at R95 each
    await poPage.addItem('2', 50, 45.00); // Another material

    // Verify PO total calculation
    const poTotal = await page.textContent('[data-testid="po-total"]');
    expect(parseFloat(poTotal?.replace('R', '').replace(',', '') || '0')).toBeGreaterThan(0);

    // Submit PO for approval
    await page.click('[data-testid="submit-po"]');

    // Get PO ID
    const url = page.url();
    const urlMatch = url.match(/purchase-orders\/(\d+)/);
    if (urlMatch) {
      purchaseOrderId = urlMatch[1];
    }

    // Verify PO submitted
    await expect(page.locator('[data-testid="po-submitted"]')).toBeVisible();
  });

  test('Manager approves purchase order', async ({ page }) => {
    // Login as admin (acting as manager)
    await loginAs(page, 'admin');

    // Navigate to pending approvals
    await page.goto('/approvals');

    // Find and approve PO
    await page.click(`[data-testid="approve-po-${purchaseOrderId}"]`);
    await page.fill('[data-testid="approval-comments"]', 'Approved for project requirements');
    await page.click('[data-testid="confirm-approval"]');

    // Verify approval
    await expect(page.locator('[data-testid="po-approved"]')).toBeVisible();

    // Check PO status updated
    await page.goto(`/purchase-orders/${purchaseOrderId}`);
    await expect(page.locator('[data-testid="status-approved"]')).toBeVisible();
  });

  test('Supplier receives email notification', async ({ page }) => {
    // Login as admin to check notification logs
    await loginAs(page, 'admin');

    // Navigate to notification logs
    await page.goto('/admin/notifications');

    // Verify PO notification sent to supplier
    await expect(page.locator('[data-testid="po-notification-sent"]')).toBeVisible();

    // Check email content would be sent
    const notificationContent = await page.textContent('[data-testid="notification-content"]');
    expect(notificationContent).toContain('Purchase Order');
    expect(notificationContent).toContain('approved');
  });

  test('Goods receipt is recorded when materials arrive', async ({ page }) => {
    // Login as admin (warehouse/receiving)
    await loginAs(page, 'admin');

    // Navigate to goods receipt
    await page.goto('/goods-receipt');

    // Create goods receipt for PO
    await page.click('[data-testid="create-goods-receipt"]');
    await page.selectOption('[data-testid="po-select"]', purchaseOrderId);
    await page.fill('[data-testid="received-date"]', new Date().toISOString().split('T')[0]);
    await page.fill('[data-testid="received-by"]', 'Warehouse Staff');

    // Record receipt quantities
    await page.fill('[data-testid="item-1-quantity"]', '100'); // Full quantity received
    await page.fill('[data-testid="item-2-quantity"]', '45'); // Partial receipt (5 short)

    // Add quality notes
    await page.fill('[data-testid="quality-notes"]', 'Materials received in good condition');

    // Save goods receipt
    await page.click('[data-testid="save-goods-receipt"]');

    // Verify goods receipt created
    await expect(page.locator('[data-testid="goods-receipt-created"]')).toBeVisible();

    // Check inventory updated
    await page.goto('/inventory');
    const materialStock = await page.textContent('[data-testid="material-1-stock"]');
    expect(parseInt(materialStock || '0')).toBeGreaterThan(0);
  });

  test('Costs roll into project actuals', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to project cost tracking
    await page.goto(`/projects/${testProjectId}/costs`);

    // Verify material costs recorded
    await expect(page.locator('[data-testid="material-costs"]')).toBeVisible();

    // Check project budget vs actual
    const actualCosts = await page.textContent('[data-testid="actual-costs"]');
    const budgetedCosts = await page.textContent('[data-testid="budgeted-costs"]');

    expect(parseFloat(actualCosts?.replace('R', '').replace(',', '') || '0')).toBeGreaterThan(0);
    expect(parseFloat(budgetedCosts?.replace('R', '').replace(',', '') || '0')).toBeGreaterThan(0);

    // Verify cost variance calculation
    await expect(page.locator('[data-testid="cost-variance"]')).toBeVisible();
  });

  test('Budget vs actual chart updates', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to project dashboard
    await page.goto(`/projects/${testProjectId}`);

    // Verify budget chart
    await expect(page.locator('[data-testid="budget-chart"]')).toBeVisible();

    // Check chart data includes new material costs
    const chartData = await page.getAttribute('[data-testid="budget-chart"]', 'data-chart-data');
    expect(chartData).toContain('materials');

    // Verify budget alerts if over budget
    const budgetStatus = await page.textContent('[data-testid="budget-status"]');
    if (budgetStatus?.includes('Over Budget')) {
      await expect(page.locator('[data-testid="budget-alert"]')).toBeVisible();
    }
  });

  test('Expense tracking and approval workflow', async ({ page }) => {
    // Login as crew member
    await loginAs(page, 'crew');

    // Navigate to expenses
    await page.goto('/expenses');

    // Create expense
    await page.click('[data-testid="create-expense"]');
    await page.selectOption('[data-testid="project-select"]', testProjectId);
    await page.fill('[data-testid="expense-description"]', 'Fuel for equipment');
    await page.fill('[data-testid="expense-amount"]', '500.00');
    await page.selectOption('[data-testid="expense-category"]', 'Equipment');
    await page.fill('[data-testid="expense-date"]', new Date().toISOString().split('T')[0]);

    // Upload receipt
    const receiptInput = page.locator('[data-testid="receipt-upload"]');
    await receiptInput.setInputFiles('./test-files/fuel-receipt.jpg');

    // Submit expense
    await page.click('[data-testid="submit-expense"]');

    // Verify expense submitted
    await expect(page.locator('[data-testid="expense-submitted"]')).toBeVisible();

    // Login as admin to approve
    await page.click('[data-testid="logout"]');
    await loginAs(page, 'admin');

    // Navigate to expense approvals
    await page.goto('/expenses/approvals');

    // Approve expense
    await page.click('[data-testid="approve-expense-1"]');
    await page.fill('[data-testid="approval-notes"]', 'Approved - valid equipment expense');
    await page.click('[data-testid="confirm-approval"]');

    // Verify approval
    await expect(page.locator('[data-testid="expense-approved"]')).toBeVisible();
  });

  test('Supplier performance tracking', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to supplier performance
    await page.goto('/suppliers/performance');

    // Check supplier metrics
    await page.click(`[data-testid="supplier-${supplierId}"]`);

    // Verify on-time delivery rate
    await expect(page.locator('[data-testid="on-time-delivery"]')).toBeVisible();

    // Verify quality rating
    await expect(page.locator('[data-testid="quality-rating"]')).toBeVisible();

    // Check supplier scorecard
    await expect(page.locator('[data-testid="supplier-scorecard"]')).toBeVisible();
  });

  test('Cost variance analysis and reporting', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to cost analysis
    await page.goto('/analytics/costs');

    // Check cost variance by category
    await expect(page.locator('[data-testid="cost-variance-chart"]')).toBeVisible();

    // Verify material cost trends
    await expect(page.locator('[data-testid="material-cost-trends"]')).toBeVisible();

    // Check budget utilization
    await expect(page.locator('[data-testid="budget-utilization"]')).toBeVisible();

    // Generate cost report
    await page.click('[data-testid="generate-report"]');
    await page.selectOption('[data-testid="report-type"]', 'cost-variance');
    await page.click('[data-testid="download-report"]');

    // Verify report generated
    await expect(page.locator('[data-testid="report-generated"]')).toBeVisible();
  });
});