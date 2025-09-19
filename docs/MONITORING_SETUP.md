# Monitoring Setup Guide

This guide provides comprehensive monitoring setup for the Construction SaaS application.

## 📊 Application Monitoring

### Health Check Endpoints

#### Basic Health Check
```bash
GET /api/health
```

Returns basic application health status:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "uptime": 3600,
  "responseTime": 45,
  "environment": "production",
  "version": "1.0.0",
  "services": {
    "database": "healthy",
    "supabase": "healthy"
  },
  "memory": {
    "rss": "150MB",
    "heapTotal": "100MB",
    "heapUsed": "80MB"
  }
}
```

#### Deep Health Check
```bash
POST /api/health
```

Returns detailed health information for all services.

### Performance Metrics

#### Web Vitals Tracking
```javascript
// lib/web-vitals.ts
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

export function trackWebVitals() {
  getCLS(sendToAnalytics);
  getFID(sendToAnalytics);
  getFCP(sendToAnalytics);
  getLCP(sendToAnalytics);
  getTTFB(sendToAnalytics);
}

function sendToAnalytics(metric) {
  // Send to your analytics service
  console.log(metric);
}
```

#### Custom Performance Metrics
```javascript
// lib/performance-metrics.ts
export function measureAPIResponse(endpoint: string, startTime: number) {
  const duration = Date.now() - startTime;

  // Send to monitoring service
  sendMetric('api_response_time', duration, {
    endpoint,
    status: 'success'
  });
}

export function measureDatabaseQuery(query: string, startTime: number) {
  const duration = Date.now() - startTime;

  if (duration > 1000) { // Log slow queries
    console.warn(`Slow query detected: ${query} (${duration}ms)`);
  }

  sendMetric('db_query_time', duration, {
    query: query.substring(0, 100) + '...',
    slow: duration > 1000
  });
}
```

## 🔍 Error Monitoring

### Sentry Configuration
```javascript
// lib/sentry.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
  integrations: [
    new Sentry.Integrations.Http({ tracing: true }),
    new Sentry.Integrations.Console(),
    new Sentry.Integrations.OnUncaughtException(),
    new Sentry.Integrations.OnUnhandledRejection(),
  ],
  beforeSend(event) {
    // Filter sensitive data
    if (event.request?.data) {
      delete event.request.data.password;
      delete event.request.data.token;
    }
    return event;
  },
});
```

### Error Boundary Component
```javascript
// components/ErrorBoundary.tsx
import React from 'react';
import * as Sentry from '@sentry/nextjs';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    Sentry.captureException(error, {
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
    });
  }

  render() {
    if (this.state.hasError) {
      return <div>Something went wrong. Please try again.</div>;
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
```

## 📈 Database Monitoring

### Query Performance Monitoring
```sql
-- Enable query statistics
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- View slow queries
SELECT
  query,
  calls,
  total_time,
  mean_time,
  rows
FROM pg_stat_statements
ORDER BY total_time DESC
LIMIT 10;

-- Reset statistics
SELECT pg_stat_statements_reset();
```

### Connection Monitoring
```javascript
// lib/db-monitor.ts
import { PrismaClient } from '@prisma/client';

export class DatabaseMonitor {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async getConnectionStats() {
    const stats = await this.prisma.$queryRaw`
      SELECT
        count(*) as active_connections,
        state,
        wait_event_type,
        wait_event
      FROM pg_stat_activity
      WHERE datname = current_database()
      GROUP BY state, wait_event_type, wait_event
    `;

    return stats;
  }

  async monitorSlowQueries(thresholdMs: number = 1000) {
    const slowQueries = await this.prisma.$queryRaw`
      SELECT
        query,
        calls,
        total_time,
        mean_time
      FROM pg_stat_statements
      WHERE mean_time > ${thresholdMs}
      ORDER BY mean_time DESC
    `;

    if (slowQueries.length > 0) {
      console.warn('Slow queries detected:', slowQueries);
      // Send alert to monitoring service
    }
  }
}
```

## 🌐 Infrastructure Monitoring

### Server Monitoring
```javascript
// lib/server-monitor.ts
import os from 'os';

export function getServerMetrics() {
  return {
    cpu: {
      usage: process.cpuUsage(),
      loadAverage: os.loadavg(),
    },
    memory: {
      total: os.totalmem(),
      free: os.freemem(),
      used: os.totalmem() - os.freemem(),
      process: process.memoryUsage(),
    },
    disk: {
      // Requires 'diskusage' package
      // usage: diskUsage(process.cwd()),
    },
    network: {
      // Network interface stats
    },
    uptime: process.uptime(),
  };
}
```

### Docker Container Monitoring
```yaml
# docker-compose.monitoring.yml
version: '3.8'
services:
  prometheus:
    image: prom/prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - grafana_data:/var/lib/grafana

  node-exporter:
    image: prom/node-exporter
    ports:
      - "9100:9100"

volumes:
  grafana_data:
```

## 📊 Business Metrics

### User Analytics
```javascript
// lib/analytics.ts
export function trackUserAction(action: string, properties: Record<string, any>) {
  // Send to analytics service (Google Analytics, Mixpanel, etc.)
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', action, properties);
  }

  // Send to internal monitoring
  sendMetric('user_action', 1, {
    action,
    ...properties,
  });
}

export function trackPageView(page: string, userId?: string) {
  trackUserAction('page_view', {
    page,
    userId,
    timestamp: new Date().toISOString(),
  });
}
```

### Business KPIs
```javascript
// lib/business-metrics.ts
export async function calculateKPIs() {
  const [
    totalUsers,
    activeProjects,
    monthlyRevenue,
    inspectionCount,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.project.count({ where: { status: 'ACTIVE' } }),
    calculateMonthlyRevenue(),
    prisma.inspection.count(),
  ]);

  return {
    totalUsers,
    activeProjects,
    monthlyRevenue,
    inspectionCount,
    averageRevenuePerUser: monthlyRevenue / totalUsers,
    projectCompletionRate: await calculateCompletionRate(),
  };
}

async function calculateMonthlyRevenue() {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const result = await prisma.payment.aggregate({
    where: {
      status: 'COMPLETED',
      payment_date: {
        gte: startOfMonth,
      },
    },
    _sum: {
      amount: true,
    },
  });

  return result._sum.amount || 0;
}
```

## 🚨 Alerting

### Alert Configuration
```javascript
// lib/alerts.ts
export class AlertManager {
  async sendAlert(severity: 'low' | 'medium' | 'high' | 'critical', message: string, details?: any) {
    const alert = {
      severity,
      message,
      details,
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
    };

    // Send to multiple channels
    await Promise.all([
      this.sendToSlack(alert),
      this.sendToEmail(alert),
      this.sendToPagerDuty(alert),
    ]);
  }

  private async sendToSlack(alert) {
    if (process.env.SLACK_WEBHOOK_URL) {
      await fetch(process.env.SLACK_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `[${alert.severity.toUpperCase()}] ${alert.message}`,
          attachments: [{
            fields: Object.entries(alert.details || {}).map(([key, value]) => ({
              title: key,
              value: String(value),
              short: true,
            })),
          }],
        }),
      });
    }
  }

  private async sendToEmail(alert) {
    // Send email alert
  }

  private async sendToPagerDuty(alert) {
    // Send PagerDuty alert for critical issues
  }
}

// Usage
export const alerts = new AlertManager();

// Alert on application errors
process.on('uncaughtException', (error) => {
  alerts.sendAlert('critical', 'Uncaught Exception', { error: error.message });
});

process.on('unhandledRejection', (reason) => {
  alerts.sendAlert('high', 'Unhandled Promise Rejection', { reason });
});
```

## 📋 Monitoring Dashboard

### Key Metrics to Monitor

#### Application Metrics
- Response time (p50, p95, p99)
- Error rate
- Throughput (requests per second)
- CPU usage
- Memory usage
- Active connections

#### Business Metrics
- Daily active users
- Monthly recurring revenue
- Project completion rate
- Customer acquisition cost
- Customer lifetime value
- Churn rate

#### Database Metrics
- Query response time
- Connection count
- Cache hit rate
- Database size
- Slow query count

#### Infrastructure Metrics
- Server uptime
- Disk usage
- Network I/O
- Load balancer metrics
- CDN performance

### Dashboard Setup

#### Grafana Dashboard
```json
// monitoring/grafana-dashboard.json
{
  "dashboard": {
    "title": "Construction SaaS Monitoring",
    "tags": ["construction", "saas"],
    "timezone": "browser",
    "panels": [
      {
        "title": "API Response Time",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))",
            "legendFormat": "95th percentile"
          }
        ]
      },
      {
        "title": "Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total{status=~\"5..\"}[5m]) / rate(http_requests_total[5m]) * 100",
            "legendFormat": "Error rate %"
          }
        ]
      }
    ]
  }
}
```

## 🔧 Maintenance & Troubleshooting

### Log Management
```javascript
// lib/logger.ts
import winston from 'winston';

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'construction-saas' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple(),
  }));
}
```

### Automated Health Checks
```javascript
// scripts/health-check.js (comprehensive health check script)
const { HealthChecker } = require('../lib/health-checker');

async function runHealthChecks() {
  const checker = new HealthChecker();

  try {
    const results = await checker.runAllChecks();

    if (!results.healthy) {
      console.error('Health check failed!');
      process.exit(1);
    }

    console.log('All health checks passed!');
  } catch (error) {
    console.error('Health check error:', error);
    process.exit(1);
  }
}

runHealthChecks();
```

## 📊 Reporting

### Daily Health Report
```javascript
// scripts/daily-report.js
const { generateDailyReport } = require('../lib/reporting');

async function sendDailyReport() {
  const report = await generateDailyReport();

  await alerts.sendAlert('low', 'Daily Health Report', {
    uptime: report.uptime,
    errorCount: report.errors,
    performance: report.performance,
    recommendations: report.recommendations,
  });
}

sendDailyReport();
```

### Performance Report
```javascript
// lib/performance-report.ts
export async function generatePerformanceReport() {
  const metrics = await collectMetrics();

  return {
    period: 'last_24_hours',
    responseTime: {
      p50: metrics.responseTime.p50,
      p95: metrics.responseTime.p95,
      p99: metrics.responseTime.p99,
    },
    errorRate: metrics.errorRate,
    throughput: metrics.throughput,
    recommendations: generateRecommendations(metrics),
  };
}

function generateRecommendations(metrics) {
  const recommendations = [];

  if (metrics.responseTime.p95 > 1000) {
    recommendations.push('Consider optimizing slow API endpoints');
  }

  if (metrics.errorRate > 0.05) {
    recommendations.push('Investigate high error rate');
  }

  return recommendations;
}
```

## 🎯 Best Practices

### Monitoring Best Practices
1. **Define SLIs/SLOs**: Service Level Indicators and Objectives
2. **Alert on Symptoms**: Alert on user impact, not just technical metrics
3. **Use the Right Tools**: Choose tools that fit your scale and budget
4. **Monitor in Production**: Test monitoring in production environment
5. **Document Incidents**: Learn from incidents and improve

### Alert Best Practices
1. **Avoid Alert Fatigue**: Only alert on actionable issues
2. **Escalation Policies**: Define who gets alerted and when
3. **On-call Rotation**: Ensure 24/7 coverage for critical alerts
4. **Runbooks**: Document response procedures for common alerts
5. **Post-mortems**: Learn from incidents

### Security Monitoring
1. **Log Security Events**: Monitor authentication failures, suspicious activity
2. **Compliance Monitoring**: Track GDPR, data retention compliance
3. **Access Monitoring**: Monitor privileged access and changes
4. **Vulnerability Scanning**: Regular security scans and updates

This monitoring setup provides comprehensive visibility into your Construction SaaS application, enabling proactive issue detection and resolution.