import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  const startTime = Date.now();

  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;

    // Check Supabase connection (if configured)
    let supabaseStatus = 'not_configured';
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, {
          method: 'HEAD',
          headers: {
            'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
          },
        });
        supabaseStatus = response.ok ? 'healthy' : 'unhealthy';
      } catch (error) {
        supabaseStatus = 'error';
      }
    }

    // Check memory usage
    const memUsage = process.memoryUsage();

    // Check environment
    const environment = process.env.NODE_ENV || 'development';

    const healthData = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      responseTime: Date.now() - startTime,
      environment,
      version: process.version,
      services: {
        database: 'healthy',
        supabase: supabaseStatus,
      },
      memory: {
        rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
        heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
        external: `${Math.round(memUsage.external / 1024 / 1024)}MB`,
      },
      system: {
        platform: process.platform,
        arch: process.arch,
        cpus: require('os').cpus().length,
        totalMemory: `${Math.round(require('os').totalmem() / 1024 / 1024 / 1024)}GB`,
        freeMemory: `${Math.round(require('os').freemem() / 1024 / 1024 / 1024)}GB`,
      },
    };

    return NextResponse.json(healthData, { status: 200 });

  } catch (error) {
    console.error('Health check failed:', error);

    const errorData = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      responseTime: Date.now() - startTime,
      services: {
        database: 'unhealthy',
        supabase: 'unknown',
      },
    };

    return NextResponse.json(errorData, { status: 503 });
  } finally {
    await prisma.$disconnect();
  }
}

export async function POST(request: NextRequest) {
  // Deep health check with more detailed tests
  const startTime = Date.now();

  try {
    const results = {
      database: { status: 'unknown' as string, details: null as any },
      supabase: { status: 'unknown' as string, details: null as any },
      storage: { status: 'unknown' as string, details: null as any },
      email: { status: 'unknown' as string, details: null as any },
      payments: { status: 'unknown' as string, details: null as any },
    };

    // Database connectivity test
    try {
      const dbStart = Date.now();
      await prisma.$queryRaw`SELECT COUNT(*) FROM companies`;
      results.database = {
        status: 'healthy',
        details: { responseTime: Date.now() - dbStart }
      };
    } catch (error) {
      results.database = {
        status: 'unhealthy',
        details: { error: error instanceof Error ? error.message : 'Database connection failed' }
      };
    }

    // Supabase connectivity test
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const sbStart = Date.now();
        const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/companies?select=id&limit=1`, {
          headers: {
            'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
            'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''}`,
          },
        });
        results.supabase = {
          status: response.ok ? 'healthy' : 'unhealthy',
          details: {
            responseTime: Date.now() - sbStart,
            statusCode: response.status
          }
        };
      } catch (error) {
        results.supabase = {
          status: 'unhealthy',
          details: { error: error instanceof Error ? error.message : 'Supabase connection failed' }
        };
      }
    }

    // Storage test (if configured)
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const storageStart = Date.now();
        const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/bucket/`, {
          headers: {
            'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
          },
        });
        results.storage = {
          status: response.ok ? 'healthy' : 'unhealthy',
          details: {
            responseTime: Date.now() - storageStart,
            statusCode: response.status
          }
        };
      } catch (error) {
        results.storage = {
          status: 'unhealthy',
          details: { error: error instanceof Error ? error.message : 'Storage connection failed' }
        };
      }
    }

    // Email service test (if configured)
    if (process.env.SMTP_HOST || process.env.SENDGRID_API_KEY || process.env.RESEND_API_KEY) {
      results.email = {
        status: 'configured',
        details: { service: process.env.SENDGRID_API_KEY ? 'sendgrid' : process.env.RESEND_API_KEY ? 'resend' : 'smtp' }
      };
    }

    // Payment gateway test (if configured)
    if (process.env.PAYFAST_MERCHANT_ID || process.env.PAYSTACK_SECRET_KEY || process.env.STRIPE_SECRET_KEY) {
      results.payments = {
        status: 'configured',
        details: {
          gateways: [
            process.env.PAYFAST_MERCHANT_ID ? 'payfast' : null,
            process.env.PAYSTACK_SECRET_KEY ? 'paystack' : null,
            process.env.STRIPE_SECRET_KEY ? 'stripe' : null,
          ].filter(Boolean)
        }
      };
    }

    const overallStatus = Object.values(results).every(service =>
      service.status === 'healthy' || service.status === 'configured'
    ) ? 'healthy' : 'degraded';

    const healthData = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      responseTime: Date.now() - startTime,
      services: results,
      environment: process.env.NODE_ENV || 'development',
    };

    return NextResponse.json(healthData, {
      status: overallStatus === 'healthy' ? 200 : 207
    });

  } catch (error) {
    console.error('Deep health check failed:', error);

    return NextResponse.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Health check failed',
      responseTime: Date.now() - startTime,
    }, { status: 503 });
  } finally {
    await prisma.$disconnect();
  }
}