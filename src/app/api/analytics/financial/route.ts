import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { startOfMonth, endOfMonth, format, subMonths, startOfYear, endOfYear } from 'date-fns';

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
    const period = searchParams.get('period') || 'monthly'; // monthly, quarterly, yearly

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

    // Set date range - default to current year if not provided
    const dateRange = {
      start: startDate ? new Date(startDate) : startOfYear(new Date()),
      end: endDate ? new Date(endDate) : endOfYear(new Date())
    };

    // Get financial analytics data
    const financialAnalytics = await getFinancialAnalytics(companyId, dateRange, period);

    return NextResponse.json({
      ...financialAnalytics,
      dateRange: {
        start: dateRange.start.toISOString(),
        end: dateRange.end.toISOString()
      },
      period
    });
  } catch (error) {
    console.error('Financial analytics API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function getFinancialAnalytics(companyId: number, dateRange: { start: Date; end: Date }, period: string) {
  // Sales conversion rates
  const salesConversion = await getSalesConversionRates(companyId, dateRange);

  // Average values and trends
  const averageValues = await getAverageValues(companyId, dateRange);

  // Periodic reports
  const periodicReports = await getPeriodicReports(companyId, dateRange, period);

  // Revenue analysis
  const revenueAnalysis = await getRevenueAnalysis(companyId, dateRange);

  // Payment performance
  const paymentPerformance = await getPaymentPerformance(companyId, dateRange);

  return {
    salesConversion,
    averageValues,
    periodicReports,
    revenueAnalysis,
    paymentPerformance
  };
}

async function getSalesConversionRates(companyId: number, dateRange: { start: Date; end: Date }) {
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

  const totalEstimates = estimates.length;
  const approvedEstimates = estimates.filter((est: any) => est.status === 'APPROVED').length;
  const conversionRate = totalEstimates > 0 ? (approvedEstimates / totalEstimates) * 100 : 0;

  // Calculate conversion by value
  const totalEstimateValue = estimates.reduce((sum: number, est: any) => sum + est.total_amount, 0);
  const approvedValue = estimates
    .filter((est: any) => est.status === 'APPROVED')
    .reduce((sum: number, est: any) => sum + est.total_amount, 0);

  // Monthly conversion trends
  const monthlyConversion: Record<string, { total: number; approved: number; rate: number }> = {};

  estimates.forEach((est: any) => {
    const monthKey = format(est.created_at, 'yyyy-MM');
    if (!monthlyConversion[monthKey]) {
      monthlyConversion[monthKey] = { total: 0, approved: 0, rate: 0 };
    }
    monthlyConversion[monthKey].total += 1;
    if (est.status === 'APPROVED') {
      monthlyConversion[monthKey].approved += 1;
    }
  });

  Object.keys(monthlyConversion).forEach(month => {
    const data = monthlyConversion[month];
    data.rate = data.total > 0 ? (data.approved / data.total) * 100 : 0;
  });

  return {
    overall: {
      totalEstimates,
      approvedEstimates,
      conversionRate: Math.round(conversionRate * 100) / 100,
      totalValue: totalEstimateValue,
      approvedValue,
      valueConversionRate: totalEstimateValue > 0 ? Math.round((approvedValue / totalEstimateValue) * 100 * 100) / 100 : 0
    },
    monthlyTrends: Object.entries(monthlyConversion).map(([month, data]) => ({
      month,
      ...data,
      rate: Math.round(data.rate * 100) / 100
    })).sort((a, b) => a.month.localeCompare(b.month))
  };
}

async function getAverageValues(companyId: number, dateRange: { start: Date; end: Date }) {
  const estimates = await prisma.estimate.findMany({
    where: {
      company_id: companyId,
      created_at: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      total_amount: true,
      status: true,
      created_at: true
    }
  });

  const invoices = await prisma.invoice.findMany({
    where: {
      company_id: companyId,
      issue_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    select: {
      total_amount: true,
      status: true,
      issue_date: true
    }
  });

  // Calculate averages
  const approvedEstimates = estimates.filter((est: any) => est.status === 'APPROVED');
  const averageEstimateValue = approvedEstimates.length > 0
    ? approvedEstimates.reduce((sum: number, est: any) => sum + est.total_amount, 0) / approvedEstimates.length
    : 0;

  const paidInvoices = invoices.filter((inv: any) => inv.status === 'PAID');
  const averageInvoiceValue = paidInvoices.length > 0
    ? paidInvoices.reduce((sum: number, inv: any) => sum + inv.total_amount, 0) / paidInvoices.length
    : 0;

  // Monthly trends
  const monthlyEstimates: Record<string, { count: number; totalValue: number; average: number }> = {};
  const monthlyInvoices: Record<string, { count: number; totalValue: number; average: number }> = {};

  approvedEstimates.forEach((est: any) => {
    const monthKey = format(est.created_at, 'yyyy-MM');
    if (!monthlyEstimates[monthKey]) {
      monthlyEstimates[monthKey] = { count: 0, totalValue: 0, average: 0 };
    }
    monthlyEstimates[monthKey].count += 1;
    monthlyEstimates[monthKey].totalValue += est.total_amount;
  });

  paidInvoices.forEach((inv: any) => {
    const monthKey = format(inv.issue_date, 'yyyy-MM');
    if (!monthlyInvoices[monthKey]) {
      monthlyInvoices[monthKey] = { count: 0, totalValue: 0, average: 0 };
    }
    monthlyInvoices[monthKey].count += 1;
    monthlyInvoices[monthKey].totalValue += inv.total_amount;
  });

  Object.keys(monthlyEstimates).forEach(month => {
    const data = monthlyEstimates[month];
    data.average = data.count > 0 ? data.totalValue / data.count : 0;
  });

  Object.keys(monthlyInvoices).forEach(month => {
    const data = monthlyInvoices[month];
    data.average = data.count > 0 ? data.totalValue / data.count : 0;
  });

  return {
    overall: {
      averageEstimateValue: Math.round(averageEstimateValue * 100) / 100,
      averageInvoiceValue: Math.round(averageInvoiceValue * 100) / 100,
      totalEstimates: approvedEstimates.length,
      totalInvoices: paidInvoices.length
    },
    monthlyTrends: {
      estimates: Object.entries(monthlyEstimates).map(([month, data]) => ({
        month,
        ...data,
        average: Math.round(data.average * 100) / 100
      })).sort((a, b) => a.month.localeCompare(b.month)),
      invoices: Object.entries(monthlyInvoices).map(([month, data]) => ({
        month,
        ...data,
        average: Math.round(data.average * 100) / 100
      })).sort((a, b) => a.month.localeCompare(b.month))
    }
  };
}

async function getPeriodicReports(companyId: number, dateRange: { start: Date; end: Date }, period: string) {
  const reports = [];

  let currentDate = new Date(dateRange.start);
  const endDate = new Date(dateRange.end);

  while (currentDate <= endDate) {
    let periodStart: Date;
    let periodEnd: Date;
    let periodLabel: string;

    if (period === 'monthly') {
      periodStart = startOfMonth(currentDate);
      periodEnd = endOfMonth(currentDate);
      periodLabel = format(currentDate, 'yyyy-MM');
      currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    } else if (period === 'quarterly') {
      const quarter = Math.floor(currentDate.getMonth() / 3);
      periodStart = new Date(currentDate.getFullYear(), quarter * 3, 1);
      periodEnd = new Date(currentDate.getFullYear(), (quarter + 1) * 3, 0);
      periodLabel = `Q${quarter + 1} ${currentDate.getFullYear()}`;
      currentDate = new Date(currentDate.getFullYear(), (quarter + 1) * 3, 1);
    } else { // yearly
      periodStart = startOfYear(currentDate);
      periodEnd = endOfYear(currentDate);
      periodLabel = currentDate.getFullYear().toString();
      currentDate = new Date(currentDate.getFullYear() + 1, 0, 1);
    }

    const periodData = await getPeriodData(companyId, periodStart, periodEnd);
    reports.push({
      period: periodLabel,
      ...periodData
    });
  }

  return reports;
}

async function getPeriodData(companyId: number, startDate: Date, endDate: Date) {
  const [estimates, invoices, payments] = await Promise.all([
    prisma.estimate.findMany({
      where: {
        company_id: companyId,
        created_at: { gte: startDate, lte: endDate }
      },
      select: { total_amount: true, status: true }
    }),
    prisma.invoice.findMany({
      where: {
        company_id: companyId,
        issue_date: { gte: startDate, lte: endDate }
      },
      select: { total_amount: true, status: true }
    }),
    prisma.payment.findMany({
      where: {
        company_id: companyId,
        payment_date: { gte: startDate, lte: endDate }
      },
      select: { amount: true, status: true }
    })
  ]);

  const estimateValue = estimates.reduce((sum: number, est: any) => sum + est.total_amount, 0);
  const approvedEstimates = estimates.filter((est: any) => est.status === 'APPROVED').length;

  const invoiceValue = invoices.reduce((sum: number, inv: any) => sum + inv.total_amount, 0);
  const paidInvoices = invoices.filter((inv: any) => inv.status === 'PAID').length;

  const paymentValue = payments.reduce((sum: number, pay: any) => sum + pay.amount, 0);
  const successfulPayments = payments.filter((pay: any) => pay.status === 'COMPLETED').length;

  return {
    estimates: {
      count: estimates.length,
      approvedCount: approvedEstimates,
      totalValue: estimateValue
    },
    invoices: {
      count: invoices.length,
      paidCount: paidInvoices,
      totalValue: invoiceValue
    },
    payments: {
      count: payments.length,
      successfulCount: successfulPayments,
      totalValue: paymentValue
    }
  };
}

async function getRevenueAnalysis(companyId: number, dateRange: { start: Date; end: Date }) {
  const invoices = await prisma.invoice.findMany({
    where: {
      company_id: companyId,
      issue_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    include: {
      payments: {
        select: {
          amount: true,
          payment_date: true,
          status: true
        }
      }
    }
  });

  const monthlyRevenue: Record<string, { invoiced: number; collected: number; outstanding: number }> = {};

  invoices.forEach((invoice: any) => {
    const monthKey = format(invoice.issue_date, 'yyyy-MM');
    if (!monthlyRevenue[monthKey]) {
      monthlyRevenue[monthKey] = { invoiced: 0, collected: 0, outstanding: 0 };
    }

    monthlyRevenue[monthKey].invoiced += invoice.total_amount;

    const collected = invoice.payments
      .filter((pay: any) => pay.status === 'COMPLETED')
      .reduce((sum: number, pay: any) => sum + pay.amount, 0);

    monthlyRevenue[monthKey].collected += collected;
    monthlyRevenue[monthKey].outstanding += invoice.total_amount - collected;
  });

  const totalInvoiced = Object.values(monthlyRevenue).reduce((sum: number, data: any) => sum + data.invoiced, 0);
  const totalCollected = Object.values(monthlyRevenue).reduce((sum: number, data: any) => sum + data.collected, 0);
  const totalOutstanding = Object.values(monthlyRevenue).reduce((sum: number, data: any) => sum + data.outstanding, 0);

  return {
    summary: {
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      collectionRate: totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100 * 100) / 100 : 0
    },
    monthlyBreakdown: Object.entries(monthlyRevenue).map(([month, data]) => ({
      month,
      ...data,
      collectionRate: data.invoiced > 0 ? Math.round((data.collected / data.invoiced) * 100 * 100) / 100 : 0
    })).sort((a, b) => a.month.localeCompare(b.month))
  };
}

async function getPaymentPerformance(companyId: number, dateRange: { start: Date; end: Date }) {
  const invoices = await prisma.invoice.findMany({
    where: {
      company_id: companyId,
      issue_date: {
        gte: dateRange.start,
        lte: dateRange.end
      }
    },
    include: {
      payments: {
        select: {
          amount: true,
          payment_date: true,
          status: true
        }
      }
    }
  });

  let totalInvoices = 0;
  let onTimePayments = 0;
  let overduePayments = 0;
  let averagePaymentDays = 0;
  let totalPaymentDays = 0;
  let paymentCount = 0;

  invoices.forEach((invoice: any) => {
    if (invoice.status === 'PAID') {
      totalInvoices += 1;

      const firstPayment = invoice.payments
        .filter((pay: any) => pay.status === 'COMPLETED')
        .sort((a: any, b: any) => new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime())[0];

      if (firstPayment && invoice.due_date) {
        const paymentDays = Math.ceil(
          (new Date(firstPayment.payment_date).getTime() - new Date(invoice.issue_date).getTime()) /
          (1000 * 60 * 60 * 24)
        );

        totalPaymentDays += paymentDays;
        paymentCount += 1;

        if (paymentDays <= 30) { // Assuming 30-day payment terms
          onTimePayments += 1;
        } else {
          overduePayments += 1;
        }
      }
    }
  });

  averagePaymentDays = paymentCount > 0 ? totalPaymentDays / paymentCount : 0;

  return {
    totalInvoices,
    onTimePayments,
    overduePayments,
    onTimeRate: totalInvoices > 0 ? Math.round((onTimePayments / totalInvoices) * 100 * 100) / 100 : 0,
    averagePaymentDays: Math.round(averagePaymentDays * 100) / 100
  };
}