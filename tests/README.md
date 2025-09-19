# Construction SaaS E2E Test Suite

A comprehensive end-to-end test suite using Playwright that validates the complete Construction SaaS application workflows, ensuring multi-tenant security and business process integrity.

## Overview

This test suite covers four major workflows:
1. **Inspection to Quote** - From site inspection to client quote approval
2. **Scheduling & Execution** - Project scheduling, crew assignment, and task completion
3. **Cost Control** - Purchase orders, goods receipt, and budget management
4. **Invoice & Payment** - Invoice generation, client payments, and reconciliation

## Test Structure

```
tests/
├── e2e/
│   ├── global-setup.ts          # Test environment setup
│   ├── global-teardown.ts       # Test environment cleanup
│   ├── utils/
│   │   ├── auth-helpers.ts      # Authentication utilities
│   │   ├── test-data-setup.ts   # Database seeding/cleanup
│   │   └── page-objects.ts      # Page object models
│   ├── workflows/
│   │   ├── inspection-to-quote.spec.ts
│   │   ├── scheduling-execution.spec.ts
│   │   ├── cost-control.spec.ts
│   │   └── invoice-payment.spec.ts
│   └── security/
│       └── multi-tenant.spec.ts
├── playwright.config.ts         # Playwright configuration
└── README.md                    # This documentation
```

## Prerequisites

- Node.js 18+
- PostgreSQL database
- Playwright browsers installed
- Environment variables configured

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Install Playwright browsers:**
   ```bash
   npm run test:install
   ```

3. **Configure environment:**
   - Copy `.env.local` and configure database connection
   - Ensure test database is accessible

4. **Setup test database:**
   ```bash
   npm run db:seed
   ```

## Running Tests

### All Tests
```bash
npm test
```

### Specific Workflows
```bash
# Individual workflow tests
npm run test:inspection-quote
npm run test:scheduling
npm run test:cost-control
npm run test:invoice-payment

# All workflow tests
npm run test:workflow
```

### Security Tests
```bash
npm run test:security
npm run test:multi-tenant
```

### Development Mode
```bash
# UI mode for test development
npm run test:ui

# Debug mode
npm run test:debug

# Headed mode (visible browser)
npm run test:headed
```

### Reporting
```bash
# View test reports
npm run test:report
```

## Test Scenarios

### 1. Inspection to Quote Workflow

**Test File:** `workflows/inspection-to-quote.spec.ts`

**Scenarios:**
- Foreman creates inspection offline and syncs when online
- Foreman captures inspection findings with photos
- Estimator converts inspection to detailed quote
- Client receives quote via email with approval link
- Client approves quote via e-signature
- System updates status and sends notifications

**Key Validations:**
- Offline data synchronization
- Multi-tenant data isolation
- Email notifications
- E-signature workflow
- Status updates and audit logging

### 2. Scheduling & Execution Workflow

**Test File:** `workflows/scheduling-execution.spec.ts`

**Scenarios:**
- Operations manager creates project schedule
- Crew members receive WhatsApp notifications
- Crew receives calendar invites
- Crew uploads progress photos
- Crew submits timesheets
- Foreman creates and resolves snags
- Client verifies work completion
- Equipment usage tracking

**Key Validations:**
- Notification delivery (WhatsApp, email, calendar)
- File upload functionality
- Timesheet calculations
- Snag management workflow
- Equipment tracking
- Real-time progress updates

### 3. Cost Control Workflow

**Test File:** `workflows/cost-control.spec.ts`

**Scenarios:**
- Purchase order creation and approval
- Supplier email notifications
- Goods receipt recording
- Cost roll-up to project actuals
- Budget vs actual chart updates
- Expense approval workflow
- Supplier performance tracking
- Cost variance analysis

**Key Validations:**
- Approval workflows
- Inventory management
- Budget tracking
- Cost variance calculations
- Supplier performance metrics
- Financial reporting

### 4. Invoice & Payment Workflow

**Test File:** `workflows/invoice-payment.spec.ts`

**Scenarios:**
- Invoice generation from approved quotes
- Variation order inclusion
- Client payment link delivery
- PayFast/Paystack payment processing
- Payment reconciliation
- Receipt generation and delivery
- Partial payment handling
- Overdue payment reminders
- Credit note creation

**Key Validations:**
- Payment gateway integration
- Multi-currency support
- Receipt generation
- Payment reconciliation
- Reminder automation
- Financial reporting

### 5. Multi-Tenant Security

**Test File:** `security/multi-tenant.spec.ts`

**Scenarios:**
- Company data isolation
- User role permissions
- Cross-tenant access prevention
- Session security
- API endpoint protection
- File upload security
- SQL injection prevention

**Key Validations:**
- Row Level Security (RLS) policies
- Authentication middleware
- Authorization checks
- Session management
- Input validation
- Audit logging

## Test Data

The test suite uses seeded data including:

- **Companies:** Test Construction Company, Another Construction Company
- **Users:** Admin, Estimator, Foreman, Crew Member
- **Clients:** Test Client with magic link authentication
- **Projects:** Test Construction Project
- **Materials & Suppliers:** Pre-configured inventory
- **Equipment:** Excavator and other machinery

## Test Utilities

### Authentication Helpers (`utils/auth-helpers.ts`)
- `loginAs(role)` - Authenticate as specific user role
- `loginAsClient()` - Client magic link authentication
- `logout()` - User logout
- `verifyUserContext()` - Validate user session and permissions
- `switchCompany()` - Multi-tenant company switching

### Test Data Setup (`utils/test-data-setup.ts`)
- `setupTestData()` - Seed database with test data
- `cleanupTestData()` - Remove test data
- `getTestCompany()` - Retrieve test company data
- `getTestProject()` - Retrieve test project data

### Page Objects (`utils/page-objects.ts`)
- `BasePage` - Common page functionality
- `DashboardPage` - Dashboard interactions
- `InspectionPage` - Inspection workflow
- `EstimatePage` - Quote management
- `SchedulePage` - Project scheduling
- `PurchaseOrderPage` - Procurement
- `InvoicePage` - Billing and payments

## Configuration

### Playwright Configuration (`playwright.config.ts`)
- Multi-browser testing (Chromium, Firefox, WebKit)
- Automatic test server startup
- Screenshot and video capture on failure
- Trace collection for debugging
- Parallel test execution

### Global Setup/Teardown
- Database seeding before tests
- Database cleanup after tests
- Browser context management

## Best Practices

### Test Organization
- Tests are organized by business workflow
- Page objects encapsulate UI interactions
- Shared utilities reduce code duplication
- Clear test descriptions and assertions

### Data Management
- Isolated test data per test run
- Automatic cleanup prevents data pollution
- Realistic test data mimics production
- Multi-tenant scenarios validated

### Security Testing
- Authentication and authorization tested
- Data isolation between tenants verified
- Input validation and SQL injection prevention
- Session security and timeout handling

### CI/CD Integration
- Tests designed for automated execution
- Comprehensive reporting and artifacts
- Parallel execution for faster feedback
- Environment-specific configuration

## Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Verify `.env.local` configuration
   - Ensure PostgreSQL is running
   - Check database permissions

2. **Browser Launch Failures**
   - Run `npm run test:install` to install browsers
   - Check system dependencies
   - Verify Node.js version compatibility

3. **Test Timeouts**
   - Increase timeout values in `playwright.config.ts`
   - Check network connectivity
   - Verify application performance

4. **Authentication Failures**
   - Ensure test database is seeded
   - Verify user credentials in test data
   - Check authentication middleware

### Debug Mode
```bash
# Run tests in debug mode
npm run test:debug

# Run specific test with debugging
npx playwright test --debug tests/e2e/workflows/inspection-to-quote.spec.ts
```

## Contributing

### Adding New Tests
1. Follow existing test structure
2. Use page objects for UI interactions
3. Include proper assertions and error handling
4. Add test data setup/cleanup as needed
5. Update this documentation

### Test Naming Convention
- Use descriptive test names
- Follow `describe`/`test`/`it` structure
- Include business context in test descriptions
- Use consistent naming patterns

## Performance Considerations

- Tests run in parallel for efficiency
- Database operations optimized
- Browser contexts reused when possible
- Screenshots/videos captured only on failures
- Test data cleanup prevents accumulation

## Future Enhancements

- API testing integration
- Mobile device testing
- Performance testing scenarios
- Load testing for concurrent users
- Accessibility testing
- Visual regression testing

---

## Summary

This comprehensive e2e test suite ensures the Construction SaaS application meets all business requirements with robust validation of:

- ✅ Complete business workflows
- ✅ Multi-tenant security
- ✅ User role permissions
- ✅ Data integrity and consistency
- ✅ Notification and communication systems
- ✅ Payment processing and reconciliation
- ✅ File upload and document management
- ✅ Audit logging and compliance

The test suite provides confidence in application stability, security, and business process correctness across all supported workflows.