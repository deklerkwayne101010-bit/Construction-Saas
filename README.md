# Construction SaaS

A comprehensive construction management platform built with Next.js, TypeScript, and Supabase. This SaaS application provides end-to-end construction project management, from inspections and estimates to scheduling, invoicing, and financial management.

## 🚀 Features

### Core Functionality
- **Multi-tenant Architecture**: Complete data isolation between companies
- **User Management**: Role-based access control (Owner, Manager, Estimator, Foreman, Crew, Accountant, Client)
- **Project Management**: Full project lifecycle management
- **Inspection Management**: Mobile-friendly inspection workflows with photo capture and GPS tracking
- **Estimate & Quoting**: Professional estimate generation with approval workflows
- **Scheduling**: Advanced task scheduling with crew assignments and equipment tracking
- **Financial Management**: Invoicing, payments, expense tracking, and budget control
- **Inventory Management**: Material tracking, purchase orders, and supplier management
- **Client Portal**: Secure client access to estimates, invoices, and project updates

### Advanced Features
- **Offline Support**: PWA with offline data synchronization
- **Real-time Notifications**: Multi-channel notifications (Email, SMS, Push, WhatsApp)
- **Payment Integration**: PayFast and Paystack payment gateways
- **Document Management**: Automated PDF generation and document storage
- **Compliance & Security**: GDPR compliance, data retention policies, audit logging
- **Mobile Optimization**: Responsive design with mobile-first approach
- **API-First Design**: RESTful API with comprehensive documentation

## 🏗️ Architecture

### Tech Stack
- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL (Supabase)
- **Authentication**: NextAuth.js with Supabase
- **Storage**: Supabase Storage for files and documents
- **Payments**: PayFast, Paystack integration
- **Notifications**: Multi-channel notification system
- **Testing**: Playwright for E2E testing
- **Deployment**: Vercel/Netlify ready

### Database Schema
The application uses a comprehensive PostgreSQL schema with 50+ models including:
- Company management with multi-tenant isolation
- User roles and permissions (RBAC)
- Project, client, and site management
- Inspection workflows with photo management
- Estimate and approval processes
- Scheduling and task management
- Financial entities (invoices, payments, expenses)
- Inventory and procurement
- Notification and audit systems

### Key Components
- **Multi-tenant Data Isolation**: Row Level Security (RLS) policies
- **Real-time Synchronization**: Background sync for offline capabilities
- **Payment Processing**: Webhook-based payment confirmation
- **Document Generation**: Automated PDF creation for estimates and invoices
- **Mobile PWA**: Service worker with offline functionality

## 📋 Prerequisites

- Node.js 18+ and npm
- Supabase account
- PostgreSQL database (via Supabase)
- Payment gateway accounts (PayFast/Paystack for production)

## 🚀 Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd construction-saas
npm install
```

### 2. Environment Setup

Copy the environment template and configure your variables:

```bash
cp .env.example .env.local
```

Required environment variables:
```env
# Database
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://[PROJECT].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[ANON_KEY]
SUPABASE_SERVICE_ROLE_KEY=[SERVICE_ROLE_KEY]

# Authentication
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=[RANDOM_SECRET]

# Payment Gateways (optional for development)
PAYFAST_MERCHANT_ID=[MERCHANT_ID]
PAYFAST_MERCHANT_KEY=[MERCHANT_KEY]
PAYSTACK_SECRET_KEY=[SECRET_KEY]

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=[EMAIL]
SMTP_PASS=[PASSWORD]

# File Storage
SUPABASE_STORAGE_URL=https://[PROJECT].supabase.co/storage/v1
```

### 3. Database Setup

Follow the Supabase setup guide in [`SUPABASE_SETUP_README.md`](SUPABASE_SETUP_README.md):

```bash
# Generate Prisma client
npx prisma generate

# Push schema to Supabase
npx prisma db push

# Seed initial data
npm run db:seed
```

### 4. Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## 🧪 Testing

### End-to-End Testing
```bash
# Run all E2E tests
npm run test

# Run specific test suites
npm run test:inspection-quote    # Inspection to quote workflow
npm run test:scheduling         # Scheduling and execution
npm run test:cost-control       # Cost control workflows
npm run test:invoice-payment    # Invoice and payment flow
npm run test:multi-tenant       # Security and multi-tenancy

# UI mode for test development
npm run test:ui

# Debug mode
npm run test:debug
```

### Test Coverage
The test suite covers:
- **Security**: Multi-tenant data isolation
- **Workflows**: Complete business process automation
- **API**: All REST endpoints
- **UI**: User interface interactions
- **Performance**: Load and stress testing

## 📚 API Documentation

### Authentication
All API endpoints require authentication except public routes.

```bash
# Login
POST /api/auth/signin
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password"
}
```

### Core Endpoints

#### Companies
```bash
GET    /api/companies          # List companies
POST   /api/companies          # Create company
GET    /api/companies/[id]     # Get company details
PUT    /api/companies/[id]     # Update company
DELETE /api/companies/[id]     # Delete company
```

#### Projects
```bash
GET    /api/projects           # List projects
POST   /api/projects           # Create project
GET    /api/projects/[id]      # Get project details
PUT    /api/projects/[id]      # Update project
DELETE /api/projects/[id]      # Delete project
```

#### Inspections
```bash
GET    /api/inspections                    # List inspections
POST   /api/inspections                    # Create inspection
GET    /api/inspections/[id]               # Get inspection
PUT    /api/inspections/[id]               # Update inspection
GET    /api/inspections/[id]/findings      # Get inspection findings
POST   /api/inspections/[id]/findings      # Add finding
GET    /api/inspections/[id]/report        # Generate inspection report
```

#### Estimates
```bash
GET    /api/estimates                      # List estimates
POST   /api/estimates                      # Create estimate
GET    /api/estimates/[id]                 # Get estimate
PUT    /api/estimates/[id]                 # Update estimate
POST   /api/estimates/[id]/approve         # Approve estimate
GET    /api/estimates/from-inspection/[inspectionId]  # Create estimate from inspection
```

#### Scheduling
```bash
GET    /api/schedules                      # List schedules
POST   /api/schedules                      # Create schedule
GET    /api/schedules/[id]                 # Get schedule
PUT    /api/schedules/[id]                 # Update schedule
GET    /api/tasks                          # List tasks
POST   /api/tasks                          # Create task
GET    /api/tasks/[id]                     # Get task
PUT    /api/tasks/[id]                     # Update task
```

#### Financial
```bash
GET    /api/invoices                       # List invoices
POST   /api/invoices                       # Create invoice
GET    /api/invoices/[id]                  # Get invoice
POST   /api/payments/initiate              # Initiate payment
POST   /api/payments/webhook/payfast       # PayFast webhook
POST   /api/payments/webhook/paystack      # Paystack webhook
```

### Client Portal
```bash
GET    /api/client/auth/magic-link         # Generate magic link
POST   /api/client/auth/verify             # Verify magic link
GET    /api/client/estimates               # Client estimates
GET    /api/client/invoices                # Client invoices
```

## 🚀 Deployment

### Vercel Deployment

1. **Connect Repository**
   - Import your GitHub repository to Vercel
   - Configure build settings

2. **Environment Variables**
   - Add all environment variables from `.env.local`
   - Configure production database URL

3. **Build Configuration**
   ```json
   {
     "buildCommand": "npm run build",
     "outputDirectory": ".next",
     "installCommand": "npm install",
     "devCommand": "npm run dev"
   }
   ```

4. **Database Migration**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

### Netlify Deployment

1. **Build Settings**
   ```toml
   [build]
     command = "npm run build"
     publish = ".next"

   [build.environment]
     NODE_VERSION = "18"
   ```

2. **Environment Variables**
   - Configure all required environment variables in Netlify dashboard

3. **Database Setup**
   - Ensure production database is configured
   - Run migrations on production database

### Production Checklist

- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] SSL certificate configured
- [ ] Domain configured
- [ ] Payment gateways configured
- [ ] Email service configured
- [ ] File storage configured
- [ ] Monitoring and logging set up
- [ ] Backup strategy implemented
- [ ] Security headers configured

## 🔧 Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Yes |
| `NEXTAUTH_URL` | NextAuth base URL | Yes |
| `NEXTAUTH_SECRET` | NextAuth secret | Yes |
| `PAYFAST_MERCHANT_ID` | PayFast merchant ID | No |
| `PAYSTACK_SECRET_KEY` | Paystack secret key | No |

### Database Configuration

The application uses Prisma with PostgreSQL. Key configurations:

- **Connection Pooling**: Enabled for production
- **SSL**: Required for production connections
- **Migrations**: Automated schema management
- **Seeding**: Initial data population

### Security Configuration

- **CORS**: Configured for allowed origins
- **CSRF Protection**: Enabled for forms
- **Rate Limiting**: API rate limiting implemented
- **Data Encryption**: Sensitive data encrypted at rest
- **Audit Logging**: All data changes logged

## 📊 Monitoring & Analytics

### Health Checks
```bash
GET /api/health  # Application health status
GET /api/metrics # Application metrics
```

### Logging
- **Application Logs**: Structured logging with Winston
- **Database Logs**: Query performance monitoring
- **Error Tracking**: Sentry integration for error monitoring
- **Performance Monitoring**: Response time and throughput metrics

### Analytics
- **User Analytics**: User behavior and feature usage
- **Business Metrics**: Project completion rates, revenue tracking
- **System Performance**: Database performance, API response times

## 🔒 Security

### Authentication & Authorization
- **JWT Tokens**: Secure token-based authentication
- **Role-Based Access Control**: Granular permissions system
- **Multi-Factor Authentication**: Optional 2FA support
- **Session Management**: Secure session handling

### Data Protection
- **Encryption**: Data encrypted in transit and at rest
- **GDPR Compliance**: Data subject rights implementation
- **Data Retention**: Configurable retention policies
- **Audit Trails**: Complete audit logging

### Network Security
- **HTTPS Only**: SSL/TLS encryption required
- **Security Headers**: OWASP recommended headers
- **Rate Limiting**: DDoS protection
- **Input Validation**: Comprehensive input sanitization

## 🚀 Performance Optimization

### Frontend Optimizations
- **Code Splitting**: Automatic route-based splitting
- **Image Optimization**: Next.js Image component with WebP
- **Bundle Analysis**: Webpack bundle analyzer
- **Caching**: Aggressive caching strategies

### Backend Optimizations
- **Database Indexing**: Optimized query performance
- **Connection Pooling**: Efficient database connections
- **Caching**: Redis caching for frequently accessed data
- **API Optimization**: Efficient data fetching and pagination

### Infrastructure Optimizations
- **CDN**: Global content delivery
- **Load Balancing**: Auto-scaling capabilities
- **Database Optimization**: Query optimization and indexing
- **Monitoring**: Real-time performance monitoring

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow TypeScript best practices
- Write comprehensive tests for new features
- Update documentation for API changes
- Ensure code passes all linting checks
- Follow conventional commit messages

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

### Documentation
- [API Documentation](docs/api.md)
- [Deployment Guide](docs/deployment.md)
- [Troubleshooting](docs/troubleshooting.md)

### Community
- [GitHub Issues](https://github.com/your-org/construction-saas/issues)
- [Discussions](https://github.com/your-org/construction-saas/discussions)

### Professional Support
For enterprise support and custom development:
- Email: support@construction-saas.com
- Website: https://construction-saas.com

---

Built with ❤️ for the construction industry
