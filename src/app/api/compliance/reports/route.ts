import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DataRetentionManager } from '@/lib/data-retention';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const reportType = searchParams.get('type');

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true, role: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    let reportData: any = {};

    switch (reportType) {
      case 'consent-summary':
        reportData = await generateConsentSummary(user.company_id);
        break;
      case 'data-retention':
        reportData = await generateDataRetentionReport(user.company_id);
        break;
      case 'audit-activity':
        reportData = await generateAuditActivityReport(user.company_id);
        break;
      case 'compliance-overview':
        reportData = await generateComplianceOverview(user.company_id);
        break;
      default:
        return NextResponse.json({ error: 'Invalid report type' }, { status: 400 });
    }

    return NextResponse.json({ data: reportData });
  } catch (error) {
    console.error('Error generating compliance report:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function generateConsentSummary(companyId: number) {
  const [
    totalConsents,
    grantedConsents,
    revokedConsents,
    expiredConsents,
    consentsByType
  ] = await Promise.all([
    prisma.consentRecord.count({ where: { company_id: companyId } }),
    prisma.consentRecord.count({ where: { company_id: companyId, status: 'GRANTED' } }),
    prisma.consentRecord.count({ where: { company_id: companyId, status: 'REVOKED' } }),
    prisma.consentRecord.count({ where: { company_id: companyId, status: 'EXPIRED' } }),
    prisma.consentRecord.groupBy({
      by: ['consent_type'],
      where: { company_id: companyId },
      _count: { id: true }
    })
  ]);

  return {
    summary: {
      total: totalConsents,
      granted: grantedConsents,
      revoked: revokedConsents,
      expired: expiredConsents,
      active: grantedConsents
    },
    byType: consentsByType.map((item: any) => ({
      type: item.consent_type,
      count: item._count.id
    }))
  };
}

async function generateDataRetentionReport(companyId: number) {
  const retentionSummary = await DataRetentionManager.getRetentionSummary(companyId);

  const policies = await prisma.dataRetentionPolicy.findMany({
    where: { company_id: companyId },
    orderBy: { data_type: 'asc' }
  });

  return {
    policies: policies.map((policy: any) => ({
      dataType: policy.data_type,
      retentionPeriodMonths: policy.retention_period_months,
      lastCleanup: policy.last_cleanup_at,
      isActive: policy.is_active
    })),
    summary: retentionSummary
  };
}

async function generateAuditActivityReport(companyId: number) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [
    totalLogs,
    logsByAction,
    logsByUser,
    recentActivity
  ] = await Promise.all([
    prisma.auditLog.count({
      where: {
        company_id: companyId,
        created_at: { gte: thirtyDaysAgo }
      }
    }),
    prisma.auditLog.groupBy({
      by: ['action'],
      where: {
        company_id: companyId,
        created_at: { gte: thirtyDaysAgo }
      },
      _count: { id: true }
    }),
    prisma.auditLog.groupBy({
      by: ['user_id'],
      where: {
        company_id: companyId,
        created_at: { gte: thirtyDaysAgo }
      },
      _count: { id: true }
    }),
    prisma.auditLog.findMany({
      where: {
        company_id: companyId,
        created_at: { gte: thirtyDaysAgo }
      },
      include: {
        user: { select: { id: true, name: true } },
        client: { select: { id: true, name: true } }
      },
      orderBy: { created_at: 'desc' },
      take: 50
    })
  ]);

  return {
    period: 'Last 30 days',
    summary: {
      totalActivities: totalLogs
    },
    activitiesByAction: logsByAction.map((item: any) => ({
      action: item.action,
      count: item._count.id
    })),
    activitiesByUser: await Promise.all(
      logsByUser.map(async (item: any) => {
        const user = await prisma.user.findUnique({
          where: { id: item.user_id! },
          select: { name: true }
        });
        return {
          userId: item.user_id,
          userName: user?.name || 'Unknown',
          count: item._count.id
        };
      })
    ),
    recentActivity: recentActivity.map((log: any) => ({
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entity_id,
      timestamp: log.created_at,
      user: log.user,
      client: log.client,
      ipAddress: log.ip_address
    }))
  };
}

async function generateComplianceOverview(companyId: number) {
  const [
    activePrivacyPolicy,
    totalConsents,
    activeRetentionPolicies,
    recentAuditLogs,
    dataRetentionSummary
  ] = await Promise.all([
    prisma.privacyPolicy.findFirst({
      where: { company_id: companyId, is_active: true }
    }),
    prisma.consentRecord.count({ where: { company_id: companyId } }),
    prisma.dataRetentionPolicy.count({
      where: { company_id: companyId, is_active: true }
    }),
    prisma.auditLog.count({
      where: { company_id: companyId }
    }),
    DataRetentionManager.getRetentionSummary(companyId)
  ]);

  const totalEligibleForDeletion = dataRetentionSummary.reduce(
    (sum, item) => sum + item.recordsEligibleForDeletion,
    0
  );

  return {
    privacyPolicy: {
      hasActivePolicy: !!activePrivacyPolicy,
      lastUpdated: activePrivacyPolicy?.updated_at
    },
    consents: {
      total: totalConsents
    },
    dataRetention: {
      activePolicies: activeRetentionPolicies,
      recordsEligibleForDeletion: totalEligibleForDeletion
    },
    auditLogs: {
      total: recentAuditLogs
    },
    compliance: {
      popiaReady: !!activePrivacyPolicy && totalConsents > 0,
      dataRetentionConfigured: activeRetentionPolicies > 0,
      auditLoggingActive: recentAuditLogs > 0
    }
  };
}