import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { startOfMonth, endOfMonth, subMonths, format } from 'date-fns';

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

    // Set date range - default to current month if not provided
    const dateRange = {
      start: startDate ? new Date(startDate) : startOfMonth(new Date()),
      end: endDate ? new Date(endDate) : endOfMonth(new Date())
    };

    // Get KPIs data
    const kpis = await getKPIs(companyId, dateRange);

    return NextResponse.json(kpis);
  } catch (error) {
    console.error('Analytics API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function getKPIs(companyId: number, dateRange: { start: Date; end: Date }) {
  // Pipeline quotes → wins conversion
  const pipelineData = await getPipelineConversion(companyId, dateRange);

  // Cost variance
  const costVariance = await getCostVariance(companyId, dateRange);

  // Job duration metrics
  const jobDuration = await getJobDurationMetrics(companyId, dateRange);

  // Labor/material cost splits
  const costSplits = await getCostSplits(companyId, dateRange);

  // On-time completion rate
  const onTimeCompletion = await getOnTimeCompletionRate(companyId, dateRange);

  // Receivables aging
  const receivablesAging = await getReceivablesAging(companyId);

  return {
    pipelineConversion: pipelineData,
    costVariance,
    jobDuration,
    costSplits,
    onTimeCompletion,
    receivablesAging,
    dateRange: {
      start: dateRange.start.toISOString(),
      end: dateRange.end.toISOString()
    }
  };
}

async function getPipelineConversion(companyId: number, dateRange: { start: Date; end: Date }) {
  const estimates = await prisma.estimate.findMany({
    where: {
      company_id: companyId,
      created_at: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      id: true,
      status: true,
      total_amount: true,
      created_at: true
    }
  });

  const totalQuotes = estimates.length;
  const wonQuotes = estimates.filter((e: any) => e.status === 'APPROVED').length;
  const conversionRate = totalQuotes > 0 ? (wonQuotes / totalQuotes) * 100 : 0;

  const totalValue = estimates.reduce((sum: number, e: any) => sum + e.total_amount, 0);
  const wonValue = estimates
    .filter((e: any) => e.status === 'APPROVED')
    .reduce((sum: number, e: any) => sum + e.total_amount, 0);

  return {
    totalQuotes,
    wonQuotes,
    conversionRate: Math.round(conversionRate * 100) / 100,
    totalValue,
    wonValue
  };
}

async function getCostVariance(companyId: number, dateRange: { start: Date; end: Date }) {
  const projects = await prisma.project.findMany({
    where: {
      company_id: companyId,
      start_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    include: {
      budgets: {
        include: {
          budget_items: true
        }
      },
      expenses: true,
      invoices: true
    }
  });

  let totalBudget = 0;
  let totalActual = 0;

  projects.forEach((project: any) => {
    // Calculate budgeted amount
    const projectBudget = project.budgets.reduce((sum: number, budget: any) => {
      return sum + budget.budget_items.reduce((itemSum: number, item: any) => itemSum + item.budgeted_amount, 0);
    }, 0);

    // Calculate actual costs (expenses + invoice amounts)
    const projectActual = project.expenses.reduce((sum: number, expense: any) => sum + expense.amount, 0) +
                         project.invoices.reduce((sum: number, invoice: any) => sum + invoice.total_amount, 0);

    totalBudget += projectBudget;
    totalActual += projectActual;
  });

  const variance = totalActual - totalBudget;
  const variancePercent = totalBudget > 0 ? (variance / totalBudget) * 100 : 0;

  return {
    totalBudget,
    totalActual,
    variance,
    variancePercent: Math.round(variancePercent * 100) / 100
  };
}

async function getJobDurationMetrics(companyId: number, dateRange: { start: Date; end: Date }) {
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
      start_date: true,
      end_date: true
    }
  });

  if (projects.length === 0) {
    return {
      averageDuration: 0,
      minDuration: 0,
      maxDuration: 0,
      totalProjects: 0
    };
  }

  const durations = projects.map((project: any) => {
    if (project.start_date && project.end_date) {
      return Math.ceil((project.end_date.getTime() - project.start_date.getTime()) / (1000 * 60 * 60 * 24));
    }
    return 0;
  }).filter((duration: number) => duration > 0);

  const averageDuration = durations.reduce((sum: number, duration: number) => sum + duration, 0) / durations.length;
  const minDuration = Math.min(...durations);
  const maxDuration = Math.max(...durations);

  return {
    averageDuration: Math.round(averageDuration),
    minDuration,
    maxDuration,
    totalProjects: projects.length
  };
}

async function getCostSplits(companyId: number, dateRange: { start: Date; end: Date }) {
  const lineItems = await prisma.estimateLineItem.findMany({
    where: {
      company_id: companyId,
      estimate: {
        created_at: {
          gte: dateRange.start,
          lte: dateRange.end
        }
      }
    },
    select: {
      category: true,
      total: true
    }
  });

  const categoryTotals = lineItems.reduce((acc: Record<string, number>, item: any) => {
    acc[item.category] = (acc[item.category] || 0) + item.total;
    return acc;
  }, {} as Record<string, number>);

  const total = Object.values(categoryTotals).reduce((sum: number, value: any) => sum + value, 0);

  const splits = Object.entries(categoryTotals).map(([category, amount]: [string, any]) => ({
    category,
    amount,
    percentage: total > 0 ? Math.round((amount / total) * 100 * 100) / 100 : 0
  }));

  return {
    splits,
    total
  };
}

async function getOnTimeCompletionRate(companyId: number, dateRange: { start: Date; end: Date }) {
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
      start_date: true,
      end_date: true
    }
  });

  if (projects.length === 0) {
    return {
      onTimeRate: 0,
      totalCompleted: 0
    };
  }

  // For simplicity, assume projects are on time if completed within 10% of estimated duration
  // In a real implementation, you'd compare against estimated end dates
  const onTimeProjects = projects.filter((project: any) => {
    if (!project.start_date || !project.end_date) return false;
    const actualDuration = project.end_date.getTime() - project.start_date.getTime();
    // Assume estimated duration is 30 days for calculation
    const estimatedDuration = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds
    return actualDuration <= estimatedDuration * 1.1; // 10% buffer
  });

  const onTimeRate = (onTimeProjects.length / projects.length) * 100;

  return {
    onTimeRate: Math.round(onTimeRate * 100) / 100,
    totalCompleted: projects.length
  };
}

async function getReceivablesAging(companyId: number) {
  const invoices = await prisma.invoice.findMany({
    where: {
      company_id: companyId,
      status: {
        in: ['SENT', 'PARTIALLY_PAID', 'OVERDUE']
      }
    },
    select: {
      due_date: true,
      balance_due: true,
      status: true
    }
  });

  const now = new Date();
  const aging = {
    current: 0, // 0-30 days
    thirtyDays: 0, // 31-60 days
    sixtyDays: 0, // 61-90 days
    ninetyDays: 0, // 90+ days
    total: 0
  };

  invoices.forEach((invoice: any) => {
    if (!invoice.due_date) return;

    const daysOverdue = Math.floor((now.getTime() - invoice.due_date.getTime()) / (1000 * 60 * 60 * 24));

    if (daysOverdue <= 0) {
      aging.current += invoice.balance_due;
    } else if (daysOverdue <= 30) {
      aging.thirtyDays += invoice.balance_due;
    } else if (daysOverdue <= 60) {
      aging.sixtyDays += invoice.balance_due;
    } else {
      aging.ninetyDays += invoice.balance_due;
    }

    aging.total += invoice.balance_due;
  });

  return aging;
}