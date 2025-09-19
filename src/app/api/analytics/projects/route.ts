import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { startOfMonth, endOfMonth, format, subMonths } from 'date-fns';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const companyId = parseInt(searchParams.get('companyId') || '0');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    if (!companyId) {
      return NextResponse.json({ error: 'Company ID is required' }, { status: 400 });
    }

    // Check user permissions
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { role: true, company_id: true }
    });

    if (!user || user.company_id !== companyId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Set date range - default to last 6 months if not provided
    const dateRange = {
      start: startDate ? new Date(startDate) : subMonths(new Date(), 6),
      end: endDate ? new Date(endDate) : new Date()
    };

    // Get project analytics data
    const projectAnalytics = await getProjectAnalytics(companyId, dateRange);

    return NextResponse.json({
      ...projectAnalytics,
      dateRange: {
        start: dateRange.start.toISOString(),
        end: dateRange.end.toISOString()
      }
    });
  } catch (error) {
    console.error('Project analytics API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function getProjectAnalytics(companyId: number, dateRange: { start: Date; end: Date }) {
  // Project status distribution
  const projectStatusData = await getProjectStatusDistribution(companyId, dateRange);

  // Project pipeline by month
  const projectPipeline = await getProjectPipeline(companyId, dateRange);

  // Project completion trends
  const completionTrends = await getProjectCompletionTrends(companyId, dateRange);

  // Project value by status
  const projectValueByStatus = await getProjectValueByStatus(companyId, dateRange);

  // Average project duration by type
  const averageDurationByType = await getAverageDurationByType(companyId, dateRange);

  // Project profitability analysis
  const profitabilityAnalysis = await getProfitabilityAnalysis(companyId, dateRange);

  return {
    projectStatusData,
    projectPipeline,
    completionTrends,
    projectValueByStatus,
    averageDurationByType,
    profitabilityAnalysis
  };
}

async function getProjectStatusDistribution(companyId: number, dateRange: { start: Date; end: Date }) {
  const projects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      created_at: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      status: true
    }
  });

  const statusCounts = projects.reduce((acc: Record<string, number>, project: any) => {
    acc[project.status] = (acc[project.status] || 0) + 1;
    return acc;
  }, {});

  return Object.entries(statusCounts).map(([status, count]: [string, any]) => ({
    status,
    count,
    percentage: projects.length > 0 ? Math.round((count / projects.length) * 100 * 100) / 100 : 0
  }));
}

async function getProjectPipeline(companyId: number, dateRange: { start: Date; end: Date }) {
  const projects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      created_at: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      created_at: true,
      status: true
    }
  });

  // Group by month and status
  const monthlyData: Record<string, Record<string, number>> = {};

  projects.forEach((project: any) => {
    const monthKey = format(project.created_at, 'yyyy-MM');
    if (!monthlyData[monthKey]) {
      monthlyData[monthKey] = {};
    }
    monthlyData[monthKey][project.status] = (monthlyData[monthKey][project.status] || 0) + 1;
  });

  return Object.entries(monthlyData).map(([month, statusData]) => ({
    month,
    ...statusData
  })).sort((a, b) => a.month.localeCompare(b.month));
}

async function getProjectCompletionTrends(companyId: number, dateRange: { start: Date; end: Date }) {
  const completedProjects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      status: 'COMPLETED',
      end_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      end_date: true
    }
  });

  // Group by month
  const monthlyCompletions: Record<string, number> = {};

  completedProjects.forEach((project: any) => {
    if (project.end_date) {
      const monthKey = format(project.end_date, 'yyyy-MM');
      monthlyCompletions[monthKey] = (monthlyCompletions[monthKey] || 0) + 1;
    }
  });

  return Object.entries(monthlyCompletions).map(([month, count]) => ({
    month,
    completed: count
  })).sort((a, b) => a.month.localeCompare(b.month));
}

async function getProjectValueByStatus(companyId: number, dateRange: { start: Date; end: Date }) {
  const projects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      created_at: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    include: {
      estimates: {
        select: {
          total_amount: true,
          status: true
        }
      }
    }
  });

  const statusValues: Record<string, number> = {};

  projects.forEach((project: any) => {
    const latestEstimate = project.estimates
      .filter((est: any) => est.status === 'APPROVED')
      .sort((a: any, b: any) => b.total_amount - a.total_amount)[0];

    if (latestEstimate) {
      statusValues[project.status] = (statusValues[project.status] || 0) + latestEstimate.total_amount;
    }
  });

  return Object.entries(statusValues).map(([status, value]) => ({
    status,
    value
  }));
}

async function getAverageDurationByType(companyId: number, dateRange: { start: Date; end: Date }) {
  // For simplicity, we'll categorize projects by budget ranges
  const projects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      status: 'COMPLETED',
      end_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      budget: true,
      start_date: true,
      end_date: true
    }
  });

  const categories: Record<string, { total: number; count: number }> = {
    'Small (< R50k)': { total: 0, count: 0 },
    'Medium (R50k - R200k)': { total: 0, count: 0 },
    'Large (R200k - R500k)': { total: 0, count: 0 },
    'Enterprise (> R500k)': { total: 0, count: 0 }
  };

  projects.forEach((project: any) => {
    if (!project.start_date || !project.end_date || !project.budget) return;

    const duration = Math.ceil((project.end_date.getTime() - project.start_date.getTime()) / (1000 * 60 * 60 * 24));

    let category: keyof typeof categories = 'Small (< R50k)';
    if (project.budget >= 500000) category = 'Enterprise (> R500k)';
    else if (project.budget >= 200000) category = 'Large (R200k - R500k)';
    else if (project.budget >= 50000) category = 'Medium (R50k - R200k)';

    categories[category].total += duration;
    categories[category].count += 1;
  });

  return Object.entries(categories).map(([category, data]) => ({
    category,
    averageDuration: data.count > 0 ? Math.round(data.total / data.count) : 0,
    projectCount: data.count
  }));
}

async function getProfitabilityAnalysis(companyId: number, dateRange: { start: Date; end: Date }) {
  const projects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      status: 'COMPLETED',
      end_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    include: {
      estimates: {
        select: {
          total_amount: true,
          status: true
        }
      },
      expenses: {
        select: {
          amount: true
        }
      },
      invoices: {
        select: {
          total_amount: true
        }
      }
    }
  });

  const profitabilityData = projects.map((project: any) => {
    const revenue = project.invoices.reduce((sum: number, inv: any) => sum + inv.total_amount, 0);
    const costs = project.expenses.reduce((sum: number, exp: any) => sum + exp.amount, 0);
    const profit = revenue - costs;
    const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

    return {
      projectId: project.id,
      projectName: project.name,
      revenue,
      costs,
      profit,
      margin: Math.round(margin * 100) / 100
    };
  });

  const profitable = profitabilityData.filter((p: any) => p.profit > 0).length;
  const unprofitable = profitabilityData.filter((p: any) => p.profit <= 0).length;

  return {
    summary: {
      totalProjects: projects.length,
      profitable,
      unprofitable,
      averageMargin: profitabilityData.length > 0
        ? Math.round(profitabilityData.reduce((sum: number, p: any) => sum + p.margin, 0) / profitabilityData.length * 100) / 100
        : 0
    },
    details: profitabilityData
  };
}