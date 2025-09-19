import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export interface TestCompany {
  id: number;
  name: string;
}

export interface TestProject {
  id: number;
  name: string;
  companyId: number;
  clientId: number;
  siteId: number;
}

// Test data constants
export const TEST_DATA = {
  companies: [
    { name: 'Test Construction Company', email: 'info@testcompany.com' },
    { name: 'Another Construction Company', email: 'info@anothercompany.com' }
  ],
  users: [
    { name: 'Test Admin', email: 'admin@testcompany.com', role: 'OWNER' as const },
    { name: 'Test Estimator', email: 'estimator@testcompany.com', role: 'ESTIMATOR' as const },
    { name: 'Test Foreman', email: 'foreman@testcompany.com', role: 'FOREMAN' as const },
    { name: 'Test Crew Member', email: 'crew@testcompany.com', role: 'CREW' as const }
  ],
  clients: [
    { name: 'Test Client', contactPerson: 'John Doe', email: 'client@testcompany.com' }
  ],
  sites: [
    { name: 'Test Site', address: '123 Test Street', latitude: -26.2041, longitude: 28.0473 }
  ],
  projects: [
    { name: 'Test Construction Project', description: 'A test construction project' }
  ],
  suppliers: [
    { name: 'Test Supplier', email: 'supplier@test.com', paymentTerms: 'Net 30' }
  ],
  materials: [
    { name: 'Test Material', unit: 'm2', unitPrice: 100.00, category: 'Building Materials' }
  ]
};

/**
 * Sets up test data in the database
 */
export async function setupTestData(): Promise<void> {
  try {
    console.log('Setting up test data...');

    // Create companies
    const companies = [];
    for (const companyData of TEST_DATA.companies) {
      const company = await prisma.company.create({
        data: companyData
      });
      companies.push(company);
    }

    // Create users for first company
    const hashedPassword = await bcrypt.hash('TestPass123!', 10);
    for (const userData of TEST_DATA.users) {
      await prisma.user.create({
        data: {
          ...userData,
          password: hashedPassword,
          companyId: companies[0].id
        }
      });
    }

    // Create clients
    const clients = [];
    for (const clientData of TEST_DATA.clients) {
      const client = await prisma.client.create({
        data: {
          ...clientData,
          companyId: companies[0].id,
          magicLinkToken: 'test-magic-link-token',
          tokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
        }
      });
      clients.push(client);
    }

    // Create sites
    const sites = [];
    for (const siteData of TEST_DATA.sites) {
      const site = await prisma.site.create({
        data: {
          ...siteData,
          companyId: companies[0].id,
          clientId: clients[0].id
        }
      });
      sites.push(site);
    }

    // Create projects
    const projects = [];
    for (const projectData of TEST_DATA.projects) {
      const project = await prisma.project.create({
        data: {
          ...projectData,
          companyId: companies[0].id,
          clientId: clients[0].id,
          siteId: sites[0].id,
          status: 'PLANNING',
          budget: 100000.00
        }
      });
      projects.push(project);
    }

    // Create suppliers
    const suppliers = [];
    for (const supplierData of TEST_DATA.suppliers) {
      const supplier = await prisma.supplier.create({
        data: {
          ...supplierData,
          companyId: companies[0].id,
          paymentTermsDays: 30
        }
      });
      suppliers.push(supplier);
    }

    // Create materials
    for (const materialData of TEST_DATA.materials) {
      await prisma.material.create({
        data: {
          ...materialData,
          companyId: companies[0].id,
          supplierId: suppliers[0].id,
          minStockLevel: 10,
          currentStock: 50
        }
      });
    }

    // Create equipment
    await prisma.equipment.create({
      data: {
        companyId: companies[0].id,
        name: 'Test Excavator',
        equipmentType: 'excavator',
        category: 'heavy_machinery',
        status: 'AVAILABLE',
        operatingCostPerHour: 150.00
      }
    });

    // Create budgets
    await prisma.budget.create({
      data: {
        companyId: companies[0].id,
        projectId: projects[0].id,
        name: 'Test Project Budget',
        category: 'Materials',
        totalBudget: 50000.00,
        startDate: new Date(),
        endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
        createdBy: 1 // Admin user
      }
    });

    console.log('Test data setup complete.');
  } catch (error) {
    console.error('Error setting up test data:', error);
    throw error;
  }
}

/**
 * Cleans up test data from the database
 */
export async function cleanupTestData(): Promise<void> {
  try {
    console.log('Cleaning up test data...');

    // Delete in reverse order to handle foreign key constraints
    await prisma.auditLog.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.inventoryTransaction.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.notificationAnalytics.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.notificationDelivery.deleteMany({ where: { notificationQueue: { company: { name: { contains: 'Test' } } } } });
    await prisma.notificationQueue.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.notificationOptOut.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.notificationTemplate.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.notification.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.documentTemplate.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.creditNote.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.payment.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.invoiceLineItem.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.invoice.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.paymentReminder.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.invoiceTemplate.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.paymentGatewayConfig.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.costVariance.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.budgetItem.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.budget.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.expense.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.goodsReceiptItem.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.goodsReceipt.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.poItem.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.poApproval.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.purchaseOrder.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.materialSupplier.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.material.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.supplierPerformanceMetric.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.supplier.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.equipment.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.snag.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.timesheet.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.taskEquipment.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.taskAssignment.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.taskNotification.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.task.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.calendarEvent.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.scheduleNotification.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.calendarExport.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.schedule.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.variationOrder.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.approval.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.estimateLineItem.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.estimateHistory.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.estimate.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.inspectionPhoto.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.inspectionFinding.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.inspection.deleteMany({ where: { company: { name: { contains: 'Test' } } } });
    await prisma.project.deleteMany({ where: { name: { contains: 'Test' } } });
    await prisma.site.deleteMany({ where: { name: { contains: 'Test' } } });
    await prisma.client.deleteMany({ where: { name: { contains: 'Test' } } });
    await prisma.user.deleteMany({ where: { name: { contains: 'Test' } } });
    await prisma.company.deleteMany({ where: { name: { contains: 'Test' } } });

    console.log('Test data cleanup complete.');
  } catch (error) {
    console.error('Error cleaning up test data:', error);
    throw error;
  }
}

/**
 * Gets test company data
 */
export async function getTestCompany(): Promise<TestCompany> {
  const company = await prisma.company.findFirst({
    where: { name: 'Test Construction Company' }
  });

  if (!company) {
    throw new Error('Test company not found');
  }

  return { id: company.id, name: company.name };
}

/**
 * Gets test project data
 */
export async function getTestProject(): Promise<TestProject> {
  const project = await prisma.project.findFirst({
    where: { name: 'Test Construction Project' },
    include: {
      client: true,
      site: true
    }
  });

  if (!project) {
    throw new Error('Test project not found');
  }

  return {
    id: project.id,
    name: project.name,
    companyId: project.companyId,
    clientId: project.clientId,
    siteId: project.siteId
  };
}