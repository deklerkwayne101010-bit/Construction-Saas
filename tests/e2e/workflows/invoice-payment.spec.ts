import { test, expect } from '@playwright/test';
import { loginAs, loginAsClient, verifyUserContext } from '../utils/auth-helpers';
import { getTestProject } from '../utils/test-data-setup';
import { DashboardPage, InvoicePage } from '../utils/page-objects';

test.describe('Invoice & Payment Workflow', () => {
  let testProjectId: string;
  let estimateId: string;
  let invoiceId: string;

  test.beforeAll(async () => {
    // Get test project data
    const testProject = await getTestProject();
    testProjectId = testProject.id.toString();
    estimateId = '1'; // Test estimate ID from seeded data
  });

  test('Invoice generated from accepted quote and variations', async ({ page }) => {
    // Login as admin/accountant
    await loginAs(page, 'admin');
    await verifyUserContext(page, {
      id: 1, // Admin user ID from seeded data
      email: 'admin@testcompany.com',
      password: 'TestPass123!',
      role: 'OWNER',
      companyId: 1
    });

    const dashboardPage = new DashboardPage(page);
    const invoicePage = new InvoicePage(page);

    // Navigate to invoices
    await page.goto('/invoices');

    // Generate invoice from estimate
    await invoicePage.generateFromEstimate(estimateId);

    // Add variation orders if any
    await page.click('[data-testid="add-variation"]');
    await page.fill('[data-testid="variation-description"]', 'Additional foundation work');
    await page.fill('[data-testid="variation-amount"]', '15000.00');
    await page.click('[data-testid="save-variation"]');

    // Verify invoice total includes variations
    const invoiceTotal = await page.textContent('[data-testid="invoice-total"]');
    expect(parseFloat(invoiceTotal?.replace('R', '').replace(',', '') || '0')).toBeGreaterThan(0);

    // Set payment terms
    await page.selectOption('[data-testid="payment-terms"]', 'Net 30');
    await page.fill('[data-testid="due-date"]', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

    // Add invoice notes
    await page.fill('[data-testid="invoice-notes"]', 'Payment due within 30 days');

    // Save invoice
    await page.click('[data-testid="save-invoice"]');

    // Get invoice ID
    const url = page.url();
    const urlMatch = url.match(/invoices\/(\d+)/);
    if (urlMatch) {
      invoiceId = urlMatch[1];
    }

    // Verify invoice created
    await expect(page.locator('[data-testid="invoice-created"]')).toBeVisible();
  });

  test('Client receives invoice and payment link', async ({ page }) => {
    // Login as client
    await loginAsClient(page);

    // Navigate to invoices
    await page.goto('/client/invoices');

    // Find the invoice
    await page.click(`[data-testid="invoice-${invoiceId}"]`);

    // Verify invoice details
    await expect(page.locator('[data-testid="invoice-amount"]')).toBeVisible();
    await expect(page.locator('[data-testid="due-date"]')).toBeVisible();
    await expect(page.locator('[data-testid="payment-link"]')).toBeVisible();

    // Check payment options
    await expect(page.locator('[data-testid="payfast-option"]')).toBeVisible();
    await expect(page.locator('[data-testid="paystack-option"]')).toBeVisible();
  });

  test('Client pays via PayFast payment link', async ({ page }) => {
    // Login as client
    await loginAsClient(page);

    // Navigate to invoice
    await page.goto(`/client/invoices/${invoiceId}`);

    // Click PayFast payment link
    const payfastLink = page.locator('[data-testid="payfast-payment-link"]');
    const href = await payfastLink.getAttribute('href');
    await page.goto(href!);

    // Simulate PayFast payment flow
    // In real scenario, this would redirect to PayFast
    await page.fill('[data-testid="card-number"]', '4111111111111111');
    await page.fill('[data-testid="expiry-date"]', '12/25');
    await page.fill('[data-testid="cvv"]', '123');
    await page.fill('[data-testid="cardholder-name"]', 'John Doe');

    // Complete payment
    await page.click('[data-testid="complete-payment"]');

    // Verify payment processing
    await expect(page.locator('[data-testid="payment-processing"]')).toBeVisible();

    // Check for success redirect
    await page.waitForURL('**/payment/success**');
    await expect(page.locator('[data-testid="payment-success"]')).toBeVisible();
  });

  test('Payment reconciliation and receipt issued', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to payments
    await page.goto('/payments');

    // Find the payment
    await page.click(`[data-testid="payment-invoice-${invoiceId}"]`);

    // Verify payment details
    await expect(page.locator('[data-testid="payment-amount"]')).toBeVisible();
    await expect(page.locator('[data-testid="payment-method"]')).toContainText('PayFast');
    await expect(page.locator('[data-testid="payment-status"]')).toContainText('Completed');

    // Reconcile payment
    await page.click('[data-testid="reconcile-payment"]');
    await page.fill('[data-testid="reconciliation-notes"]', 'Payment received and reconciled');
    await page.click('[data-testid="confirm-reconciliation"]');

    // Verify reconciliation
    await expect(page.locator('[data-testid="payment-reconciled"]')).toBeVisible();

    // Check invoice status updated
    await page.goto(`/invoices/${invoiceId}`);
    await expect(page.locator('[data-testid="status-paid"]')).toBeVisible();
  });

  test('Client receives payment receipt and confirmation', async ({ page }) => {
    // Login as client
    await loginAsClient(page);

    // Navigate to payments
    await page.goto('/client/payments');

    // Find payment record
    await page.click(`[data-testid="payment-${invoiceId}"]`);

    // Verify receipt details
    await expect(page.locator('[data-testid="receipt-number"]')).toBeVisible();
    await expect(page.locator('[data-testid="payment-date"]')).toBeVisible();
    await expect(page.locator('[data-testid="receipt-download"]')).toBeVisible();

    // Download receipt
    await page.click('[data-testid="download-receipt"]');

    // Verify download initiated
    await expect(page.locator('[data-testid="download-started"]')).toBeVisible();
  });

  test('Partial payments and payment reminders', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Create invoice for partial payment scenario
    await page.goto('/invoices');
    await page.click('[data-testid="create-invoice"]');
    await page.selectOption('[data-testid="project-select"]', testProjectId);
    await page.fill('[data-testid="invoice-amount"]', '10000.00');
    await page.fill('[data-testid="due-date"]', new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    await page.click('[data-testid="save-invoice"]');

    // Get new invoice ID
    const url = page.url();
    const urlMatch = url.match(/invoices\/(\d+)/);
    const newInvoiceId = urlMatch ? urlMatch[1] : '';

    // Record partial payment
    await page.goto(`/invoices/${newInvoiceId}`);
    await page.click('[data-testid="record-payment"]');
    await page.fill('[data-testid="payment-amount"]', '5000.00'); // Half payment
    await page.selectOption('[data-testid="payment-method"]', 'EFT');
    await page.fill('[data-testid="reference-number"]', 'REF123456');
    await page.click('[data-testid="save-payment"]');

    // Verify partial payment recorded
    await expect(page.locator('[data-testid="status-partially-paid"]')).toBeVisible();

    // Check balance due
    const balanceDue = await page.textContent('[data-testid="balance-due"]');
    expect(parseFloat(balanceDue?.replace('R', '').replace(',', '') || '0')).toBe(5000.00);
  });

  test('Overdue payment reminders and follow-up', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to payment reminders
    await page.goto('/payments/reminders');

    // Check overdue invoices
    await expect(page.locator('[data-testid="overdue-invoices"]')).toBeVisible();

    // Send payment reminder
    await page.click('[data-testid="send-reminder"]');
    await page.selectOption('[data-testid="reminder-type"]', 'first_reminder');
    await page.fill('[data-testid="reminder-message"]', 'Payment is now overdue. Please settle at your earliest convenience.');
    await page.click('[data-testid="send-reminder-confirm"]');

    // Verify reminder sent
    await expect(page.locator('[data-testid="reminder-sent"]')).toBeVisible();

    // Check reminder history
    await expect(page.locator('[data-testid="reminder-history"]')).toBeVisible();
  });

  test('Credit notes for adjustments', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to credit notes
    await page.goto('/credit-notes');

    // Create credit note from invoice
    await page.click('[data-testid="create-credit-note"]');
    await page.selectOption('[data-testid="invoice-select"]', invoiceId);
    await page.fill('[data-testid="credit-amount"]', '1000.00');
    await page.fill('[data-testid="credit-reason"]', 'Adjustment for work variation');
    await page.click('[data-testid="save-credit-note"]');

    // Verify credit note created
    await expect(page.locator('[data-testid="credit-note-created"]')).toBeVisible();

    // Check invoice updated with credit
    await page.goto(`/invoices/${invoiceId}`);
    await expect(page.locator('[data-testid="credit-applied"]')).toBeVisible();

    // Verify adjusted total
    const adjustedTotal = await page.textContent('[data-testid="adjusted-total"]');
    expect(parseFloat(adjustedTotal?.replace('R', '').replace(',', '') || '0')).toBeGreaterThan(0);
  });

  test('Payment gateway integration testing', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to payment gateway settings
    await page.goto('/admin/payment-gateways');

    // Test PayFast configuration
    await page.click('[data-testid="test-payfast"]');
    await page.fill('[data-testid="test-amount"]', '100.00');
    await page.click('[data-testid="run-test"]');

    // Verify test payment
    await expect(page.locator('[data-testid="payfast-test-success"]')).toBeVisible();

    // Test Paystack configuration
    await page.click('[data-testid="test-paystack"]');
    await page.click('[data-testid="run-test"]');

    // Verify test payment
    await expect(page.locator('[data-testid="paystack-test-success"]')).toBeVisible();
  });

  test('Financial reporting and analytics', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to financial reports
    await page.goto('/reports/financial');

    // Check accounts receivable
    await expect(page.locator('[data-testid="accounts-receivable"]')).toBeVisible();

    // Verify payment status summary
    await expect(page.locator('[data-testid="payment-status-summary"]')).toBeVisible();

    // Check cash flow projection
    await expect(page.locator('[data-testid="cash-flow-chart"]')).toBeVisible();

    // Generate financial report
    await page.click('[data-testid="generate-report"]');
    await page.selectOption('[data-testid="report-type"]', 'payment-summary');
    await page.click('[data-testid="download-report"]');

    // Verify report generated
    await expect(page.locator('[data-testid="report-generated"]')).toBeVisible();
  });
});