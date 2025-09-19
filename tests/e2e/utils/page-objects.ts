import { Page, Locator } from '@playwright/test';

/**
 * Base page object with common functionality
 */
export class BasePage {
  protected page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState('networkidle');
  }

  async clickElement(selector: string): Promise<void> {
    await this.page.click(selector);
  }

  async fillInput(selector: string, value: string): Promise<void> {
    await this.page.fill(selector, value);
  }

  async selectOption(selector: string, value: string): Promise<void> {
    await this.page.selectOption(selector, value);
  }

  async getText(selector: string): Promise<string> {
    return await this.page.textContent(selector) || '';
  }

  async isVisible(selector: string): Promise<boolean> {
    return await this.page.isVisible(selector);
  }

  async waitForSelector(selector: string): Promise<void> {
    await this.page.waitForSelector(selector);
  }
}

/**
 * Dashboard page object
 */
export class DashboardPage extends BasePage {
  private readonly inspectionButton = '[data-testid="create-inspection"]';
  private readonly projectButton = '[data-testid="create-project"]';
  private readonly scheduleButton = '[data-testid="create-schedule"]';

  async navigateToInspections(): Promise<void> {
    await this.clickElement(this.inspectionButton);
  }

  async navigateToProjects(): Promise<void> {
    await this.clickElement(this.projectButton);
  }

  async navigateToSchedules(): Promise<void> {
    await this.clickElement(this.scheduleButton);
  }
}

/**
 * Inspection page object
 */
export class InspectionPage extends BasePage {
  private readonly createInspectionButton = '[data-testid="create-inspection-btn"]';
  private readonly projectSelect = '[data-testid="project-select"]';
  private readonly scheduledDateInput = '[data-testid="scheduled-date"]';
  private readonly submitButton = '[data-testid="submit-inspection"]';
  private readonly findingsList = '[data-testid="findings-list"]';
  private readonly addFindingButton = '[data-testid="add-finding"]';
  private readonly completeInspectionButton = '[data-testid="complete-inspection"]';

  async createInspection(projectId: string, scheduledDate: string): Promise<void> {
    await this.clickElement(this.createInspectionButton);
    await this.selectOption(this.projectSelect, projectId);
    await this.fillInput(this.scheduledDateInput, scheduledDate);
    await this.clickElement(this.submitButton);
  }

  async addFinding(description: string, severity: string, area: string): Promise<void> {
    await this.clickElement(this.addFindingButton);
    await this.fillInput('[data-testid="finding-description"]', description);
    await this.selectOption('[data-testid="finding-severity"]', severity);
    await this.fillInput('[data-testid="finding-area"]', area);
    await this.clickElement('[data-testid="save-finding"]');
  }

  async completeInspection(): Promise<void> {
    await this.clickElement(this.completeInspectionButton);
  }

  async getFindingsCount(): Promise<number> {
    const findings = await this.page.$$(this.findingsList + ' > *');
    return findings.length;
  }
}

/**
 * Estimate page object
 */
export class EstimatePage extends BasePage {
  private readonly createFromInspectionButton = '[data-testid="create-from-inspection"]';
  private readonly lineItemsTable = '[data-testid="line-items-table"]';
  private readonly addLineItemButton = '[data-testid="add-line-item"]';
  private readonly sendToClientButton = '[data-testid="send-to-client"]';
  private readonly approveButton = '[data-testid="approve-estimate"]';

  async createFromInspection(inspectionId: string): Promise<void> {
    await this.clickElement(this.createFromInspectionButton);
    await this.selectOption('[data-testid="inspection-select"]', inspectionId);
    await this.clickElement('[data-testid="create-estimate-btn"]');
  }

  async addLineItem(description: string, quantity: number, unitPrice: number): Promise<void> {
    await this.clickElement(this.addLineItemButton);
    await this.fillInput('[data-testid="line-item-description"]', description);
    await this.fillInput('[data-testid="line-item-quantity"]', quantity.toString());
    await this.fillInput('[data-testid="line-item-price"]', unitPrice.toString());
    await this.clickElement('[data-testid="save-line-item"]');
  }

  async sendToClient(): Promise<void> {
    await this.clickElement(this.sendToClientButton);
  }

  async approveEstimate(): Promise<void> {
    await this.clickElement(this.approveButton);
  }
}

/**
 * Schedule page object
 */
export class SchedulePage extends BasePage {
  private readonly createScheduleButton = '[data-testid="create-schedule-btn"]';
  private readonly addTaskButton = '[data-testid="add-task"]';
  private readonly assignCrewButton = '[data-testid="assign-crew"]';
  private readonly sendNotificationsButton = '[data-testid="send-notifications"]';

  async createSchedule(projectId: string, name: string): Promise<void> {
    await this.clickElement(this.createScheduleButton);
    await this.selectOption('[data-testid="project-select"]', projectId);
    await this.fillInput('[data-testid="schedule-name"]', name);
    await this.clickElement('[data-testid="save-schedule"]');
  }

  async addTask(name: string, startDate: string, endDate: string): Promise<void> {
    await this.clickElement(this.addTaskButton);
    await this.fillInput('[data-testid="task-name"]', name);
    await this.fillInput('[data-testid="task-start-date"]', startDate);
    await this.fillInput('[data-testid="task-end-date"]', endDate);
    await this.clickElement('[data-testid="save-task"]');
  }

  async assignCrew(taskId: string, userId: string): Promise<void> {
    await this.clickElement(`[data-testid="task-${taskId}"]`);
    await this.clickElement(this.assignCrewButton);
    await this.selectOption('[data-testid="crew-select"]', userId);
    await this.clickElement('[data-testid="assign-crew-confirm"]');
  }

  async sendNotifications(): Promise<void> {
    await this.clickElement(this.sendNotificationsButton);
  }
}

/**
 * Purchase Order page object
 */
export class PurchaseOrderPage extends BasePage {
  private readonly createPOButton = '[data-testid="create-po-btn"]';
  private readonly supplierSelect = '[data-testid="supplier-select"]';
  private readonly addItemButton = '[data-testid="add-po-item"]';
  private readonly approveButton = '[data-testid="approve-po"]';

  async createPurchaseOrder(supplierId: string, projectId: string): Promise<void> {
    await this.clickElement(this.createPOButton);
    await this.selectOption(this.supplierSelect, supplierId);
    await this.selectOption('[data-testid="project-select"]', projectId);
    await this.clickElement('[data-testid="save-po"]');
  }

  async addItem(materialId: string, quantity: number, unitPrice: number): Promise<void> {
    await this.clickElement(this.addItemButton);
    await this.selectOption('[data-testid="material-select"]', materialId);
    await this.fillInput('[data-testid="item-quantity"]', quantity.toString());
    await this.fillInput('[data-testid="item-price"]', unitPrice.toString());
    await this.clickElement('[data-testid="save-item"]');
  }

  async approvePurchaseOrder(): Promise<void> {
    await this.clickElement(this.approveButton);
  }
}

/**
 * Invoice page object
 */
export class InvoicePage extends BasePage {
  private readonly generateFromEstimateButton = '[data-testid="generate-from-estimate"]';
  private readonly sendInvoiceButton = '[data-testid="send-invoice"]';
  private readonly recordPaymentButton = '[data-testid="record-payment"]';

  async generateFromEstimate(estimateId: string): Promise<void> {
    await this.clickElement(this.generateFromEstimateButton);
    await this.selectOption('[data-testid="estimate-select"]', estimateId);
    await this.clickElement('[data-testid="generate-invoice-btn"]');
  }

  async sendInvoice(): Promise<void> {
    await this.clickElement(this.sendInvoiceButton);
  }

  async recordPayment(amount: number, method: string): Promise<void> {
    await this.clickElement(this.recordPaymentButton);
    await this.fillInput('[data-testid="payment-amount"]', amount.toString());
    await this.selectOption('[data-testid="payment-method"]', method);
    await this.clickElement('[data-testid="save-payment"]');
  }
}