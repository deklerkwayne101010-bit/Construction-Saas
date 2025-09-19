import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { AuditLogger } from '@/lib/audit-logger';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const consentId = parseInt(params.id);
    if (isNaN(consentId)) {
      return NextResponse.json({ error: 'Invalid consent ID' }, { status: 400 });
    }

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true, name: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Find and revoke the consent
    const consent = await prisma.consentRecord.findFirst({
      where: {
        id: consentId,
        company_id: user.company_id,
        status: 'GRANTED'
      }
    });

    if (!consent) {
      return NextResponse.json({ error: 'Consent not found or already revoked' }, { status: 404 });
    }

    // Update consent status
    const updatedConsent = await prisma.consentRecord.update({
      where: { id: consentId },
      data: {
        status: 'REVOKED',
        revoked_at: new Date(),
      },
      include: {
        client: { select: { id: true, name: true, email: true } },
        user: { select: { id: true, name: true, email: true } }
      }
    });

    // Audit log
    await AuditLogger.logUpdate(
      user.company_id,
      parseInt(session.user.id),
      'ConsentRecord',
      consentId,
      { status: 'GRANTED', revoked_at: null },
      { status: 'REVOKED', revoked_at: new Date() }
    );

    return NextResponse.json({ data: updatedConsent });
  } catch (error) {
    console.error('Error revoking consent:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}