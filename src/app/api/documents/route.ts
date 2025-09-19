import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { templateManager } from '@/lib/template-manager';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const generateDocumentSchema = z.object({
  templateType: z.string(),
  templateId: z.number().optional(),
  data: z.object({}).passthrough(),
  branding: z.object({
    logoUrl: z.string().optional(),
    primaryColor: z.string().optional(),
    secondaryColor: z.string().optional(),
    companyName: z.string().optional(),
    companyReg: z.string().optional(),
    companyVat: z.string().optional(),
    footerText: z.string().optional(),
  }).optional(),
  pdfOptions: z.object({
    format: z.enum(['A4', 'A3', 'Letter']).optional(),
    orientation: z.enum(['portrait', 'landscape']).optional(),
    margin: z.object({
      top: z.string().optional(),
      right: z.string().optional(),
      bottom: z.string().optional(),
      left: z.string().optional(),
    }).optional(),
  }).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = generateDocumentSchema.parse(body);

    // Get company ID from user
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Add company ID to data for template rendering
    const dataWithCompany = {
      ...validatedData.data,
      companyId: user.company_id,
    };

    // Generate the PDF
    const pdfBuffer = await templateManager.generateDocument({
      templateType: validatedData.templateType,
      templateId: validatedData.templateId,
      data: dataWithCompany,
      branding: validatedData.branding,
      pdfOptions: validatedData.pdfOptions,
    });

    // Return PDF as response
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${validatedData.templateType}_${Date.now()}.pdf"`,
      },
    });

  } catch (error) {
    console.error('Document generation error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to generate document' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');

    if (!type) {
      return NextResponse.json({ error: 'Type parameter required' }, { status: 400 });
    }

    // Get company ID from user
    const user = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { company_id: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get available templates for this type
    const templates = await templateManager.getTemplatesByType(user.company_id, type);

    return NextResponse.json({ templates });

  } catch (error) {
    console.error('Error fetching templates:', error);
    return NextResponse.json(
      { error: 'Failed to fetch templates' },
      { status: 500 }
    );
  }
}