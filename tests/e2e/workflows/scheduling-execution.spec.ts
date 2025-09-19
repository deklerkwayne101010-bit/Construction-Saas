import { test, expect } from '@playwright/test';
import { loginAs, verifyUserContext } from '../utils/auth-helpers';
import { getTestProject } from '../utils/test-data-setup';
import { DashboardPage, SchedulePage } from '../utils/page-objects';

test.describe('Scheduling & Execution Workflow', () => {
  let testProjectId: string;
  let scheduleId: string;
  let taskId: string;

  test.beforeAll(async () => {
    // Get test project data
    const testProject = await getTestProject();
    testProjectId = testProject.id.toString();
  });

  test('Operations manager schedules job and assigns crew', async ({ page }) => {
    // Login as admin (operations manager)
    await loginAs(page, 'admin');
    await verifyUserContext(page, {
      id: 1, // Admin user ID from seeded data
      email: 'admin@testcompany.com',
      password: 'TestPass123!',
      role: 'OWNER',
      companyId: 1
    });

    const dashboardPage = new DashboardPage(page);
    const schedulePage = new SchedulePage(page);

    // Navigate to schedules
    await dashboardPage.navigateToSchedules();

    // Create new schedule
    await schedulePage.createSchedule(testProjectId, 'Test Construction Schedule');

    // Add tasks to schedule
    const startDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 2 days from now
    const endDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // 5 days from now

    await schedulePage.addTask('Foundation preparation', startDate, endDate);
    await schedulePage.addTask('Concrete pouring', startDate, endDate);
    await schedulePage.addTask('Brick laying', startDate, endDate);

    // Get schedule ID from URL
    const url = page.url();
    const urlMatch = url.match(/schedules\/(\d+)/);
    if (urlMatch) {
      scheduleId = urlMatch[1];
    }

    // Assign crew to tasks
    await schedulePage.assignCrew('1', '4'); // Assign foreman to first task
    await schedulePage.assignCrew('2', '5'); // Assign crew member to second task

    // Send notifications to crew
    await schedulePage.sendNotifications();

    // Verify notifications sent
    await expect(page.locator('[data-testid="notifications-sent"]')).toBeVisible();
  });

  test('Crew receives WhatsApp notification and calendar invite', async ({ page }) => {
    // Login as crew member
    await loginAs(page, 'crew');
    await verifyUserContext(page, {
      id: 5, // Crew user ID from seeded data
      email: 'crew@testcompany.com',
      password: 'TestPass123!',
      role: 'CREW',
      companyId: 1
    });

    // Check notifications
    await page.goto('/notifications');
    await expect(page.locator('[data-testid="task-assigned-notification"]')).toBeVisible();

    // Check calendar
    await page.goto('/calendar');
    await expect(page.locator('[data-testid="scheduled-task"]')).toBeVisible();

    // Verify task details
    await page.click('[data-testid="scheduled-task"]');
    await expect(page.locator('[data-testid="task-details"]')).toBeVisible();
    await expect(page.locator('[data-testid="task-dates"]')).toBeVisible();
    await expect(page.locator('[data-testid="assigned-equipment"]')).toBeVisible();
  });

  test('Crew uploads progress photos and submits timesheets', async ({ page }) => {
    // Login as crew member
    await loginAs(page, 'crew');

    // Navigate to assigned tasks
    await page.goto('/tasks');

    // Select first task
    await page.click('[data-testid="task-1"]');

    // Upload progress photos
    const fileInput = page.locator('[data-testid="photo-upload"]');
    await fileInput.setInputFiles('./test-files/progress-photo1.jpg');
    await fileInput.setInputFiles('./test-files/progress-photo2.jpg');

    // Verify photos uploaded
    await expect(page.locator('[data-testid="uploaded-photos"]')).toBeVisible();
    const photoCount = await page.locator('[data-testid="photo-item"]').count();
    expect(photoCount).toBe(2);

    // Submit timesheet
    await page.click('[data-testid="submit-timesheet"]');
    await page.fill('[data-testid="hours-worked"]', '8');
    await page.fill('[data-testid="work-description"]', 'Completed foundation preparation');
    await page.click('[data-testid="save-timesheet"]');

    // Verify timesheet submitted
    await expect(page.locator('[data-testid="timesheet-submitted"]')).toBeVisible();
  });

  test('Foreman creates snag and crew resolves it', async ({ page }) => {
    // Login as foreman
    await loginAs(page, 'foreman');

    // Navigate to tasks and select first task
    await page.goto('/tasks');
    await page.click('[data-testid="task-1"]');
    const url = page.url();
    const urlMatch = url.match(/tasks\/(\d+)/);
    if (urlMatch) {
      taskId = urlMatch[1];
    }

    // Create snag
    await page.click('[data-testid="create-snag"]');
    await page.fill('[data-testid="snag-description"]', 'Uneven concrete surface needs correction');
    await page.selectOption('[data-testid="snag-priority"]', 'HIGH');
    await page.selectOption('[data-testid="snag-category"]', 'Quality');
    await page.click('[data-testid="save-snag"]');

    // Verify snag created
    await expect(page.locator('[data-testid="snag-created"]')).toBeVisible();

    // Login as crew to resolve snag
    await page.click('[data-testid="logout"]');
    await loginAs(page, 'crew');

    // Navigate to snags
    await page.goto('/snags');

    // Find and resolve snag
    await page.click('[data-testid="snag-1"]');
    await page.fill('[data-testid="resolution-notes"]', 'Surface corrected with additional concrete');
    await page.click('[data-testid="upload-resolution-photo"]');
    const resolutionPhoto = page.locator('[data-testid="resolution-photo-upload"]');
    await resolutionPhoto.setInputFiles('./test-files/resolution-photo.jpg');
    await page.click('[data-testid="resolve-snag"]');

    // Verify snag resolved
    await expect(page.locator('[data-testid="snag-resolved"]')).toBeVisible();
  });

  test('Client verifies work completion', async ({ page }) => {
    // Login as client
    await page.goto('/client/auth/signin');
    await page.fill('[data-testid="client-email"]', 'client@testcompany.com');
    await page.click('[data-testid="send-magic-link"]');

    // Simulate magic link click
    await page.goto('/client/auth/verify?token=test-magic-link-token');

    // Navigate to project progress
    await page.goto('/client/projects');

    // View completed task
    await page.click('[data-testid="project-1"]');
    await page.click('[data-testid="view-progress"]');

    // Verify progress photos
    await expect(page.locator('[data-testid="progress-photos"]')).toBeVisible();

    // Verify timesheets
    await expect(page.locator('[data-testid="timesheet-records"]')).toBeVisible();

    // Approve work completion
    await page.click('[data-testid="approve-completion"]');
    await page.fill('[data-testid="approval-notes"]', 'Work completed satisfactorily');
    await page.click('[data-testid="submit-approval"]');

    // Verify approval recorded
    await expect(page.locator('[data-testid="approval-recorded"]')).toBeVisible();
  });

  test('System tracks equipment usage and maintenance', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to equipment tracking
    await page.goto('/equipment');

    // Check equipment usage
    await page.click('[data-testid="equipment-1"]'); // Test excavator
    await expect(page.locator('[data-testid="usage-hours"]')).toBeVisible();
    await expect(page.locator('[data-testid="maintenance-due"]')).toBeVisible();

    // Schedule maintenance if needed
    const maintenanceStatus = await page.textContent('[data-testid="maintenance-status"]');
    if (maintenanceStatus?.includes('Due')) {
      await page.click('[data-testid="schedule-maintenance"]');
      await page.fill('[data-testid="maintenance-description"]', 'Regular service and inspection');
      await page.click('[data-testid="save-maintenance"]');

      // Verify maintenance scheduled
      await expect(page.locator('[data-testid="maintenance-scheduled"]')).toBeVisible();
    }
  });

  test('Operations dashboard shows real-time progress', async ({ page }) => {
    // Login as admin
    await loginAs(page, 'admin');

    // Navigate to operations dashboard
    await page.goto('/dashboard');

    // Verify schedule progress
    await expect(page.locator('[data-testid="schedule-progress"]')).toBeVisible();

    // Verify task completion status
    await expect(page.locator('[data-testid="task-completion-chart"]')).toBeVisible();

    // Verify crew productivity metrics
    await expect(page.locator('[data-testid="crew-productivity"]')).toBeVisible();

    // Verify equipment utilization
    await expect(page.locator('[data-testid="equipment-utilization"]')).toBeVisible();

    // Check for any alerts or issues
    const alertsCount = await page.locator('[data-testid="alert-item"]').count();
    if (alertsCount > 0) {
      console.log(`Found ${alertsCount} operational alerts`);
    }
  });
});