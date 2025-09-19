import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { AuditLogger } from '@/lib/audit-logger';
import { ConsentType, ConsentStatus } from '@/types/entities';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get('clientId');
    const userId = searchParams.get('userId');
    const consentType = searchParams.get('consentType') as ConsentType;

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const where: any = {
      company_id: user.company_id,
    };

    if (clientId) where.client_id = parseInt(clientId);
    if (userId) where.user_id = parseInt(userId);
    if (consentType) where.consent_type = consentType;

    const consents = await prisma.consentRecord.findMany({
      where,
      include: {
        client: {
          select: { id: true, name: true, email: true }
        },
        user: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    return NextResponse.json({ data: consents });
  } catch (error) {
    console.error('Error fetching consents:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { clientId, userId, consentType, purpose, dataCategories, lawfulBasis, thirdParties } = body;

    if (!consentType || !purpose) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Get user's company
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true, name: true }
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get active privacy policy for consent text
    const activePolicy = await prisma.privacyPolicy.findFirst({
      where: {
        company_id: user.company_id,
        is_active: true
      },
      select: { id: true, content: true, summary: true }
    });

    if (!activePolicy) {
      return NextResponse.json({ error: 'No active privacy policy found' }, { status: 400 });
    }

    // Create consent record
    const consent = await prisma.consentRecord.create({
      data: {
        company_id: user.company_id,
        client_id: clientId ? parseInt(clientId) : null,
        user_id: userId ? parseInt(userId) : null,
        consent_type: consentType,
        status: 'GRANTED',
        granted_at: new Date(),
        consent_text: activePolicy.summary || activePolicy.content.substring(0, 500),
        purpose,
        data_categories: dataCategories,
        lawful_basis: lawfulBasis,
        third_parties: thirdParties,
      },
      include: {
        client: { select: { id: true, name: true, email: true } },
        user: { select: { id: true, name: true, email: true } }
      }
    });

    // Audit log
    await AuditLogger.logCreate(
      user.company_id,
      parseInt(session.user.id),
      'ConsentRecord',
      consent.id,
      {
        consent_type: consentType,
        purpose,
        client_id: clientId,
        user_id: userId
      }
    );

    return NextResponse.json({ data: consent }, { status: 201 });
  } catch (error) {
    console.error('Error creating consent:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}