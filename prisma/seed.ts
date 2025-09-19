import { PrismaClient, Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting seed...')

  // Create company
  const company = await prisma.company.create({
    data: {
      name: 'ReBuildCo (Pty) Ltd',
      address: '123 Construction Street, Johannesburg, South Africa',
      phone: '+27 11 123 4567',
      email: 'info@rebuildco.co.za',
      default_vat_rate: 15.0,
    },
  })

  console.log('✅ Company created:', company.name)

  // Hash password utility
  const hashPassword = async (password: string) => {
    return await bcrypt.hash(password, 12)
  }

  // Create users
  const users = await Promise.all([
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'John Smith',
        email: 'owner@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'OWNER',
      },
    }),
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'Sarah Johnson',
        email: 'ops@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'MANAGER',
      },
    }),
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'Mike Davis',
        email: 'estimator@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'ESTIMATOR',
      },
    }),
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'David Wilson',
        email: 'foreman@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'FOREMAN',
      },
    }),
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'Tom Brown',
        email: 'crew1@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'CREW',
      },
    }),
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'Lisa Garcia',
        email: 'crew2@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'CREW',
      },
    }),
    prisma.user.create({
      data: {
        company_id: company.id,
        name: 'Robert Taylor',
        email: 'accountant@rebuildco.co.za',
        password: await hashPassword('password123'),
        role: 'ACCOUNTANT',
      },
    }),
  ])

  console.log('✅ Users created:', users.length)

  // Create client
  const client = await prisma.client.create({
    data: {
      company_id: company.id,
      name: 'ABC Properties',
      contact_person: 'Jane Doe',
      email: 'jane.doe@abcproperties.co.za',
      phone: '+27 21 987 6543',
      address: '456 Property Avenue, Cape Town, South Africa',
    },
  })

  console.log('✅ Client created:', client.name)

  // Create site
  const site = await prisma.site.create({
    data: {
      company_id: company.id,
      client_id: client.id,
      name: 'Residential Property - 123 Main Street',
      address: '123 Main Street, Sandton, Johannesburg, South Africa',
      latitude: -26.1076,
      longitude: 28.0567,
    },
  })

  console.log('✅ Site created:', site.name)

  // Create projects
  const projects = await Promise.all([
    prisma.project.create({
      data: {
        company_id: company.id,
        client_id: client.id,
        site_id: site.id,
        name: 'Roof Leak Repair',
        description: 'Emergency roof leak repair and waterproofing',
        status: 'ACTIVE',
        start_date: new Date('2024-09-01'),
        end_date: new Date('2024-09-15'),
        budget: 25000.00,
      },
    }),
    prisma.project.create({
      data: {
        company_id: company.id,
        client_id: client.id,
        site_id: site.id,
        name: 'Kitchen Rebuild',
        description: 'Complete kitchen renovation and modernization',
        status: 'ACTIVE',
        start_date: new Date('2024-09-10'),
        end_date: new Date('2024-10-10'),
        budget: 85000.00,
      },
    }),
    prisma.project.create({
      data: {
        company_id: company.id,
        client_id: client.id,
        site_id: site.id,
        name: 'Flood Damage Repair',
        description: 'Water damage restoration and repairs after flooding',
        status: 'PLANNING',
        start_date: new Date('2024-09-20'),
        end_date: new Date('2024-10-20'),
        budget: 120000.00,
      },
    }),
  ])

  console.log('✅ Projects created:', projects.length)

  // Create materials
  const materials = await Promise.all([
    prisma.material.create({
      data: {
        company_id: company.id,
        name: 'Portland Cement 50kg',
        description: 'High quality Portland cement for construction',
        unit: 'bag',
        unit_price: 180.00,
        category: 'Cement & Concrete',
        sku: 'CEM-PRT-50KG',
        min_stock_level: 20,
        current_stock: 50,
        reorder_point: 25,
      },
    }),
    prisma.material.create({
      data: {
        company_id: company.id,
        name: 'Clay Bricks (Standard)',
        description: 'Standard size clay bricks for wall construction',
        unit: 'each',
        unit_price: 8.50,
        category: 'Bricks & Blocks',
        sku: 'BRK-CLY-STD',
        min_stock_level: 500,
        current_stock: 1200,
        reorder_point: 600,
      },
    }),
    prisma.material.create({
      data: {
        company_id: company.id,
        name: 'Corrugated Roofing Sheets',
        description: 'Galvanized corrugated iron roofing sheets',
        unit: 'sheet',
        unit_price: 95.00,
        category: 'Roofing',
        sku: 'ROF-COR-3M',
        min_stock_level: 50,
        current_stock: 150,
        reorder_point: 75,
      },
    }),
    prisma.material.create({
      data: {
        company_id: company.id,
        name: 'Steel Reinforcing Bars',
        description: 'Deformed steel reinforcing bars for concrete',
        unit: 'meter',
        unit_price: 45.00,
        category: 'Steel & Metal',
        sku: 'STL-REB-12MM',
        min_stock_level: 100,
        current_stock: 300,
        reorder_point: 150,
      },
    }),
    prisma.material.create({
      data: {
        company_id: company.id,
        name: 'Plaster Sand',
        description: 'Fine plaster sand for finishing work',
        unit: 'cubic_meter',
        unit_price: 850.00,
        category: 'Sand & Aggregates',
        sku: 'SND-PLST-FINE',
        min_stock_level: 10,
        current_stock: 25,
        reorder_point: 15,
      },
    }),
    prisma.material.create({
      data: {
        company_id: company.id,
        name: 'Pine Timber 38x114mm',
        description: 'Structural pine timber for framing',
        unit: 'meter',
        unit_price: 85.00,
        category: 'Timber & Lumber',
        sku: 'TMB-PNE-38x114',
        min_stock_level: 50,
        current_stock: 120,
        reorder_point: 75,
      },
    }),
  ])

  console.log('✅ Materials created:', materials.length)

  // Create suppliers
  const suppliers = await Promise.all([
    prisma.supplier.create({
      data: {
        company_id: company.id,
        name: 'Builders Warehouse',
        contact_person: 'Mark Thompson',
        email: 'mark.thompson@builders.co.za',
        phone: '+27 21 555 0123',
        address: '1 Warehouse Road, Cape Town, South Africa',
        payment_terms: 'Net 30',
        payment_terms_days: 30,
        credit_limit: 500000.00,
        performance_rating: 4.5,
        last_order_date: new Date('2024-08-15'),
        total_orders_value: 125000.00,
        on_time_delivery_rate: 95.0,
        quality_rating: 4.2,
      },
    }),
    prisma.supplier.create({
      data: {
        company_id: company.id,
        name: 'Cashbuild',
        contact_person: 'Susan van der Merwe',
        email: 'susan.vdm@cashbuild.co.za',
        phone: '+27 11 555 0456',
        address: '45 Building Street, Johannesburg, South Africa',
        payment_terms: 'Net 15',
        payment_terms_days: 15,
        credit_limit: 300000.00,
        performance_rating: 4.2,
        last_order_date: new Date('2024-08-20'),
        total_orders_value: 89000.00,
        on_time_delivery_rate: 92.0,
        quality_rating: 4.0,
      },
    }),
    prisma.supplier.create({
      data: {
        company_id: company.id,
        name: 'Italtile',
        contact_person: 'Roberto Bianchi',
        email: 'roberto.bianchi@italtile.co.za',
        phone: '+27 31 555 0789',
        address: '12 Tile Avenue, Durban, South Africa',
        payment_terms: 'Net 45',
        payment_terms_days: 45,
        credit_limit: 750000.00,
        performance_rating: 4.8,
        last_order_date: new Date('2024-08-10'),
        total_orders_value: 245000.00,
        on_time_delivery_rate: 98.0,
        quality_rating: 4.7,
      },
    }),
  ])

  console.log('✅ Suppliers created:', suppliers.length)

  // Create material-supplier relationships
  await Promise.all([
    prisma.materialSupplier.create({
      data: {
        company_id: company.id,
        material_id: materials[0].id, // Cement
        supplier_id: suppliers[0].id, // Builders Warehouse
        supplier_sku: 'BW-CEM-001',
        supplier_price: 175.00,
        is_preferred: true,
        lead_time_days: 2,
        moq: 10,
      },
    }),
    prisma.materialSupplier.create({
      data: {
        company_id: company.id,
        material_id: materials[1].id, // Bricks
        supplier_id: suppliers[1].id, // Cashbuild
        supplier_sku: 'CB-BRK-001',
        supplier_price: 8.20,
        is_preferred: true,
        lead_time_days: 3,
        moq: 500,
      },
    }),
    prisma.materialSupplier.create({
      data: {
        company_id: company.id,
        material_id: materials[2].id, // Roofing sheets
        supplier_id: suppliers[0].id, // Builders Warehouse
        supplier_sku: 'BW-ROF-001',
        supplier_price: 92.00,
        is_preferred: true,
        lead_time_days: 5,
        moq: 25,
      },
    }),
  ])

  console.log('✅ Material-supplier relationships created')

  // Create inspections with photos
  for (const project of projects) {
    const inspection = await prisma.inspection.create({
      data: {
        company_id: company.id,
        project_id: project.id,
        inspector_id: users[2].id, // Estimator
        scheduled_date: new Date(project.start_date!.getTime() - 2 * 24 * 60 * 60 * 1000), // 2 days before start
        completed_date: new Date(project.start_date!.getTime() - 1 * 24 * 60 * 60 * 1000), // 1 day before start
        status: 'COMPLETED',
        notes: `Pre-construction inspection for ${project.name}`,
        latitude: site.latitude,
        longitude: site.longitude,
        accuracy: 5.0,
      },
    })

    // Create inspection findings
    const findings = await Promise.all([
      prisma.inspectionFinding.create({
        data: {
          company_id: company.id,
          inspection_id: inspection.id,
          description: 'Water damage visible on ceiling',
          severity: 'HIGH',
          status: 'OPEN',
          area: 'Living Room',
          measurements: { width: 2.5, height: 1.8, area: 4.5 },
        },
      }),
      prisma.inspectionFinding.create({
        data: {
          company_id: company.id,
          inspection_id: inspection.id,
          description: 'Cracked foundation corner',
          severity: 'MEDIUM',
          status: 'OPEN',
          area: 'Exterior',
          measurements: { length: 0.3, depth: 0.05 },
        },
      }),
    ])

    // Create inspection photos (6 per inspection)
    const photoUrls = [
      'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=800&h=600&fit=crop',
    ]

    for (let i = 0; i < 6; i++) {
      await prisma.inspectionPhoto.create({
        data: {
          company_id: company.id,
          inspection_id: inspection.id,
          finding_id: i < 2 ? findings[i % 2].id : null,
          filename: `inspection_${inspection.id}_photo_${i + 1}.jpg`,
          original_name: `photo_${i + 1}.jpg`,
          url: photoUrls[i],
          size: 2048000 + (i * 100000), // Varying sizes
          mime_type: 'image/jpeg',
          latitude: site.latitude! + (Math.random() - 0.5) * 0.001,
          longitude: site.longitude! + (Math.random() - 0.5) * 0.001,
          accuracy: 3.0 + Math.random() * 2.0,
        },
      })
    }

    console.log(`✅ Inspection created for ${project.name} with 6 photos`)
  }

  // Create estimates with line items
  for (const project of projects) {
    const estimate = await prisma.estimate.create({
      data: {
        company_id: company.id,
        project_id: project.id,
        client_id: client.id,
        name: `${project.name} - Estimate`,
        version: 1,
        status: 'APPROVED',
        vat_rate: 15.0,
        markup_percentage: 25.0,
        discount_percentage: 0.0,
        subtotal: project.budget! * 0.8, // 80% of budget
        vat_amount: (project.budget! * 0.8) * 0.15,
        total_amount: project.budget! * 0.8 * 1.15,
        approval_token: `token_${project.id}`,
        signed_at: new Date(),
        signed_by: 'Jane Doe',
      },
    })

    // Calculate line items total
    let subtotal = 0
    const lineItems = []

    // Labor line items
    const laborItems = [
      { description: 'Site preparation and setup', quantity: 8, unit_price: 450.00 },
      { description: 'Demolition work', quantity: 16, unit_price: 380.00 },
      { description: 'Structural repairs', quantity: 24, unit_price: 520.00 },
      { description: 'Finishing work', quantity: 20, unit_price: 420.00 },
    ]

    for (const item of laborItems) {
      const total = item.quantity * item.unit_price
      subtotal += total
      lineItems.push({
        company_id: company.id,
        estimate_id: estimate.id,
        description: item.description,
        category: 'LABOR' as const,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total: total,
      })
    }

    // Material line items
    const materialItems = [
      { description: 'Building materials and supplies', quantity: 1, unit_price: project.budget! * 0.4 },
      { description: 'Specialized repair materials', quantity: 1, unit_price: project.budget! * 0.2 },
      { description: 'Finishing materials', quantity: 1, unit_price: project.budget! * 0.1 },
      { description: 'Equipment rental', quantity: 1, unit_price: project.budget! * 0.1 },
    ]

    for (const item of materialItems) {
      const total = item.quantity * item.unit_price
      subtotal += total
      lineItems.push({
        company_id: company.id,
        estimate_id: estimate.id,
        description: item.description,
        category: 'MATERIAL' as const,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total: total,
      })
    }

    // Create line items
    await Promise.all(
      lineItems.map(item =>
        prisma.estimateLineItem.create({ data: item })
      )
    )

    // Update estimate with correct totals
    const vat_amount = subtotal * 0.15
    const total_amount = subtotal + vat_amount

    await prisma.estimate.update({
      where: { id: estimate.id },
      data: {
        subtotal,
        vat_amount,
        total_amount,
      },
    })

    console.log(`✅ Estimate created for ${project.name} with 8 line items`)
  }

  // Create schedules and tasks
  for (const project of projects) {
    const schedule = await prisma.schedule.create({
      data: {
        company_id: company.id,
        project_id: project.id,
        name: `${project.name} - Schedule`,
        description: `Project schedule for ${project.name}`,
        start_date: project.start_date!,
        end_date: project.end_date!,
        status: 'ACTIVE',
        working_hours_start: '07:00',
        working_hours_end: '17:00',
        working_days: '["monday","tuesday","wednesday","thursday","friday"]',
        timezone: 'Africa/Johannesburg',
      },
    })

    // Create tasks
    const tasks = await Promise.all([
      prisma.task.create({
        data: {
          company_id: company.id,
          schedule_id: schedule.id,
          name: 'Site Preparation',
          description: 'Prepare site for construction work',
          status: 'COMPLETED',
          priority: 'HIGH',
          start_date: project.start_date,
          end_date: new Date(project.start_date!.getTime() + 2 * 24 * 60 * 60 * 1000),
          estimated_hours: 16,
          actual_hours: 18,
          progress: 100,
          assigned_to: users[3].id, // Foreman
          location: 'Main construction area',
        },
      }),
      prisma.task.create({
        data: {
          company_id: company.id,
          schedule_id: schedule.id,
          name: 'Material Procurement',
          description: 'Order and receive required materials',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          start_date: new Date(project.start_date!.getTime() + 1 * 24 * 60 * 60 * 1000),
          end_date: new Date(project.start_date!.getTime() + 5 * 24 * 60 * 60 * 1000),
          estimated_hours: 8,
          actual_hours: 6,
          progress: 75,
          assigned_to: users[1].id, // Ops Manager
        },
      }),
      prisma.task.create({
        data: {
          company_id: company.id,
          schedule_id: schedule.id,
          name: 'Main Construction Work',
          description: 'Execute main construction activities',
          status: 'IN_PROGRESS',
          priority: 'MEDIUM',
          start_date: new Date(project.start_date!.getTime() + 3 * 24 * 60 * 60 * 1000),
          end_date: new Date(project.end_date!.getTime() - 3 * 24 * 60 * 60 * 1000),
          estimated_hours: 120,
          actual_hours: 95,
          progress: 60,
          assigned_to: users[3].id, // Foreman
          weather_dependent: true,
        },
      }),
      prisma.task.create({
        data: {
          company_id: company.id,
          schedule_id: schedule.id,
          name: 'Quality Inspection',
          description: 'Conduct quality checks and inspections',
          status: 'TODO',
          priority: 'HIGH',
          start_date: new Date(project.end_date!.getTime() - 2 * 24 * 60 * 60 * 1000),
          end_date: new Date(project.end_date!.getTime() - 1 * 24 * 60 * 60 * 1000),
          estimated_hours: 12,
          progress: 0,
          assigned_to: users[2].id, // Estimator
          quality_checkpoints: ['Structural integrity', 'Safety compliance', 'Finish quality'],
        },
      }),
    ])

    // Create task assignments
    await Promise.all([
      prisma.taskAssignment.create({
        data: {
          company_id: company.id,
          task_id: tasks[0].id,
          user_id: users[3].id, // Foreman
          role: 'lead',
          assigned_by: users[1].id, // Ops Manager
          hours_allocated: 16,
        },
      }),
      prisma.taskAssignment.create({
        data: {
          company_id: company.id,
          task_id: tasks[0].id,
          user_id: users[4].id, // Crew 1
          role: 'worker',
          assigned_by: users[3].id, // Foreman
          hours_allocated: 8,
        },
      }),
      prisma.taskAssignment.create({
        data: {
          company_id: company.id,
          task_id: tasks[2].id,
          user_id: users[3].id, // Foreman
          role: 'supervisor',
          assigned_by: users[1].id, // Ops Manager
          hours_allocated: 80,
        },
      }),
      prisma.taskAssignment.create({
        data: {
          company_id: company.id,
          task_id: tasks[2].id,
          user_id: users[4].id, // Crew 1
          role: 'worker',
          assigned_by: users[3].id, // Foreman
          hours_allocated: 40,
        },
      }),
      prisma.taskAssignment.create({
        data: {
          company_id: company.id,
          task_id: tasks[2].id,
          user_id: users[5].id, // Crew 2
          role: 'worker',
          assigned_by: users[3].id, // Foreman
          hours_allocated: 40,
        },
      }),
    ])

    // Create timesheets
    await Promise.all([
      prisma.timesheet.create({
        data: {
          company_id: company.id,
          user_id: users[4].id, // Crew 1
          task_id: tasks[0].id,
          date: new Date(project.start_date!.getTime() + 1 * 24 * 60 * 60 * 1000),
          hours: 8,
          description: 'Site preparation work',
        },
      }),
      prisma.timesheet.create({
        data: {
          company_id: company.id,
          user_id: users[4].id, // Crew 1
          task_id: tasks[2].id,
          date: new Date(project.start_date!.getTime() + 4 * 24 * 60 * 60 * 1000),
          hours: 8,
          description: 'Main construction work',
        },
      }),
      prisma.timesheet.create({
        data: {
          company_id: company.id,
          user_id: users[5].id, // Crew 2
          task_id: tasks[2].id,
          date: new Date(project.start_date!.getTime() + 4 * 24 * 60 * 60 * 1000),
          hours: 7.5,
          description: 'Construction work',
        },
      }),
    ])

    console.log(`✅ Schedule and tasks created for ${project.name}`)
  }

  // Create purchase orders
  const purchaseOrders = await Promise.all([
    prisma.purchaseOrder.create({
      data: {
        company_id: company.id,
        supplier_id: suppliers[0].id, // Builders Warehouse
        project_id: projects[0].id, // Roof Leak Repair
        status: 'APPROVED',
        order_number: 'PO-2024-001',
        order_date: new Date('2024-09-01'),
        required_date: new Date('2024-09-05'),
        total_amount: 15250.00,
        tax_amount: 2287.50,
        discount_amount: 0,
        shipping_amount: 500.00,
        notes: 'Urgent delivery required for roof repair project',
        approval_required: true,
        approved_by: users[1].id, // Ops Manager
        approved_at: new Date('2024-09-01'),
        created_by: users[3].id, // Foreman
      },
    }),
    prisma.purchaseOrder.create({
      data: {
        company_id: company.id,
        supplier_id: suppliers[1].id, // Cashbuild
        project_id: projects[1].id, // Kitchen Rebuild
        status: 'SENT',
        order_number: 'PO-2024-002',
        order_date: new Date('2024-09-05'),
        required_date: new Date('2024-09-12'),
        total_amount: 34500.00,
        tax_amount: 5175.00,
        discount_amount: 500.00,
        shipping_amount: 750.00,
        notes: 'Kitchen renovation materials',
        approval_required: true,
        approved_by: users[1].id, // Ops Manager
        approved_at: new Date('2024-09-05'),
        created_by: users[2].id, // Estimator
      },
    }),
  ])

  // Create PO items
  await Promise.all([
    prisma.pOItem.create({
      data: {
        company_id: company.id,
        po_id: purchaseOrders[0].id,
        material_id: materials[2].id, // Roofing sheets
        quantity: 50,
        unit_price: 92.00,
        total: 4600.00,
      },
    }),
    prisma.pOItem.create({
      data: {
        company_id: company.id,
        po_id: purchaseOrders[0].id,
        material_id: materials[0].id, // Cement
        quantity: 25,
        unit_price: 175.00,
        total: 4375.00,
      },
    }),
    prisma.pOItem.create({
      data: {
        company_id: company.id,
        po_id: purchaseOrders[0].id,
        material_id: materials[4].id, // Sand
        quantity: 8,
        unit_price: 850.00,
        total: 6800.00,
      },
    }),
    prisma.pOItem.create({
      data: {
        company_id: company.id,
        po_id: purchaseOrders[1].id,
        material_id: materials[1].id, // Bricks
        quantity: 800,
        unit_price: 8.20,
        total: 6560.00,
      },
    }),
    prisma.pOItem.create({
      data: {
        company_id: company.id,
        po_id: purchaseOrders[1].id,
        material_id: materials[5].id, // Timber
        quantity: 150,
        unit_price: 85.00,
        total: 12750.00,
      },
    }),
  ])

  console.log('✅ Purchase orders created with items')

  // Create expenses
  await Promise.all([
    prisma.expense.create({
      data: {
        company_id: company.id,
        project_id: projects[0].id,
        user_id: users[4].id, // Crew 1
        description: 'Fuel for generator during roof repairs',
        amount: 450.00,
        tax_amount: 67.50,
        date: new Date('2024-09-03'),
        category: 'Fuel',
        status: 'APPROVED',
        approved_by: users[1].id, // Ops Manager
        approved_at: new Date('2024-09-04'),
        reimbursed_date: new Date('2024-09-10'),
      },
    }),
    prisma.expense.create({
      data: {
        company_id: company.id,
        project_id: projects[1].id,
        user_id: users[3].id, // Foreman
        description: 'Safety equipment for kitchen renovation',
        amount: 1200.00,
        tax_amount: 180.00,
        date: new Date('2024-09-08'),
        category: 'Equipment',
        status: 'APPROVED',
        approved_by: users[1].id, // Ops Manager
        approved_at: new Date('2024-09-09'),
      },
    }),
    prisma.expense.create({
      data: {
        company_id: company.id,
        project_id: projects[2].id,
        user_id: users[5].id, // Crew 2
        description: 'Water damage assessment tools',
        amount: 350.00,
        tax_amount: 52.50,
        date: new Date('2024-09-15'),
        category: 'Tools',
        status: 'PENDING',
      },
    }),
  ])

  console.log('✅ Expenses created')

  // Create budgets
  await Promise.all([
    prisma.budget.create({
      data: {
        company_id: company.id,
        project_id: projects[0].id,
        name: 'Roof Repair Materials Budget',
        description: 'Budget for roofing materials and supplies',
        category: 'Materials',
        total_budget: 15000.00,
        spent_amount: 8750.00,
        committed_amount: 6750.00,
        status: 'ACTIVE',
        start_date: new Date('2024-09-01'),
        end_date: new Date('2024-09-15'),
        created_by: users[2].id, // Estimator
      },
    }),
    prisma.budget.create({
      data: {
        company_id: company.id,
        project_id: projects[1].id,
        name: 'Kitchen Renovation Labor Budget',
        description: 'Budget for labor costs in kitchen renovation',
        category: 'Labor',
        total_budget: 35000.00,
        spent_amount: 18000.00,
        committed_amount: 12000.00,
        status: 'ACTIVE',
        start_date: new Date('2024-09-10'),
        end_date: new Date('2024-10-10'),
        created_by: users[1].id, // Ops Manager
      },
    }),
  ])

  console.log('✅ Budgets created')

  // Create invoices
  const invoices = await Promise.all([
    prisma.invoice.create({
      data: {
        company_id: company.id,
        project_id: projects[0].id,
        client_id: client.id,
        estimate_id: (await prisma.estimate.findFirst({
          where: { project_id: projects[0].id }
        }))!.id,
        invoice_number: 'INV-2024-001',
        status: 'SENT',
        issue_date: new Date('2024-09-08'),
        due_date: new Date('2024-09-22'),
        payment_terms: 'Net 14 days',
        subtotal: 20000.00,
        vat_rate: 15.0,
        vat_amount: 3000.00,
        total_amount: 23000.00,
        paid_amount: 11500.00,
        balance_due: 11500.00,
        notes: 'Progress payment for roof leak repair',
        sent_date: new Date('2024-09-08'),
        created_by: users[6].id, // Accountant
      },
    }),
    prisma.invoice.create({
      data: {
        company_id: company.id,
        project_id: projects[1].id,
        client_id: client.id,
        estimate_id: (await prisma.estimate.findFirst({
          where: { project_id: projects[1].id }
        }))!.id,
        invoice_number: 'INV-2024-002',
        status: 'PAID',
        issue_date: new Date('2024-09-20'),
        due_date: new Date('2024-10-04'),
        payment_terms: 'Net 14 days',
        subtotal: 68000.00,
        vat_rate: 15.0,
        vat_amount: 10200.00,
        total_amount: 78200.00,
        paid_amount: 78200.00,
        balance_due: 0.00,
        notes: 'Final payment for kitchen rebuild',
        sent_date: new Date('2024-09-20'),
        created_by: users[6].id, // Accountant
      },
    }),
  ])

  // Create invoice line items
  await Promise.all([
    prisma.invoiceLineItem.create({
      data: {
        company_id: company.id,
        invoice_id: invoices[0].id,
        description: 'Roof leak repair - Phase 1',
        quantity: 1,
        unit_price: 20000.00,
        total: 20000.00,
        category: 'LABOR',
      },
    }),
    prisma.invoiceLineItem.create({
      data: {
        company_id: company.id,
        invoice_id: invoices[1].id,
        description: 'Kitchen rebuild - Complete renovation',
        quantity: 1,
        unit_price: 68000.00,
        total: 68000.00,
        category: 'LABOR',
      },
    }),
  ])

  console.log('✅ Invoices created with line items')

  // Create payments
  await Promise.all([
    prisma.payment.create({
      data: {
        company_id: company.id,
        invoice_id: invoices[0].id,
        amount: 11500.00,
        payment_date: new Date('2024-09-15'),
        status: 'COMPLETED',
        method: 'EFT',
        transaction_id: 'TXN_001_20240915',
        reference_number: 'REF_001',
        processed_by: users[6].id, // Accountant
      },
    }),
    prisma.payment.create({
      data: {
        company_id: company.id,
        invoice_id: invoices[1].id,
        amount: 78200.00,
        payment_date: new Date('2024-09-25'),
        status: 'COMPLETED',
        method: 'EFT',
        transaction_id: 'TXN_002_20240925',
        reference_number: 'REF_002',
        processed_by: users[6].id, // Accountant
      },
    }),
  ])

  console.log('✅ Payments created')

  // Create notifications
  await Promise.all([
    prisma.notification.create({
      data: {
        company_id: company.id,
        user_id: users[1].id, // Ops Manager
        type: 'EMAIL',
        title: 'New Project Assigned',
        message: 'You have been assigned as project manager for Roof Leak Repair project.',
        read: false,
      },
    }),
    prisma.notification.create({
      data: {
        company_id: company.id,
        user_id: users[3].id, // Foreman
        type: 'PUSH',
        title: 'Task Due Soon',
        message: 'Site preparation task is due in 2 days.',
        read: false,
      },
    }),
    prisma.notification.create({
      data: {
        company_id: company.id,
        user_id: users[6].id, // Accountant
        type: 'EMAIL',
        title: 'Payment Received',
        message: 'Payment of R11,500.00 received for Invoice INV-2024-001.',
        read: true,
      },
    }),
  ])

  console.log('✅ Notifications created')

  // Create audit logs
  await Promise.all([
    prisma.auditLog.create({
      data: {
        company_id: company.id,
        user_id: users[0].id, // Owner
        action: 'CREATE',
        entity: 'Project',
        entity_id: projects[0].id,
        changes: { action: 'Created new project', project_name: projects[0].name },
        ip_address: '192.168.1.100',
        user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    }),
    prisma.auditLog.create({
      data: {
        company_id: company.id,
        user_id: users[6].id, // Accountant
        action: 'UPDATE',
        entity: 'Invoice',
        entity_id: invoices[0].id,
        changes: { action: 'Updated payment status', old_status: 'SENT', new_status: 'PARTIALLY_PAID' },
        ip_address: '192.168.1.101',
        user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      },
    }),
    prisma.auditLog.create({
      data: {
        company_id: company.id,
        user_id: users[2].id, // Estimator
        action: 'CREATE',
        entity: 'Estimate',
        entity_id: (await prisma.estimate.findFirst({
          where: { project_id: projects[0].id }
        }))!.id,
        changes: { action: 'Created project estimate', total_amount: 28750.00 },
        ip_address: '192.168.1.102',
        user_agent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
      },
    }),
  ])

  console.log('✅ Audit logs created')

  // Create document templates
  await Promise.all([
    prisma.documentTemplate.create({
      data: {
        company_id: company.id,
        name: 'Standard Estimate Template',
        type: 'ESTIMATE',
        content: {
          header: 'ReBuildCo Estimate',
          sections: ['Client Details', 'Project Scope', 'Line Items', 'Terms & Conditions'],
          footer: 'Thank you for choosing ReBuildCo',
        },
      },
    }),
    prisma.documentTemplate.create({
      data: {
        company_id: company.id,
        name: 'Invoice Template',
        type: 'INVOICE',
        content: {
          header: 'ReBuildCo Invoice',
          sections: ['Billing Details', 'Line Items', 'Payment Terms', 'Banking Details'],
          footer: 'Payment due within 14 days',
        },
      },
    }),
  ])

  console.log('✅ Document templates created')

  console.log('🎉 Seed data creation completed successfully!')
  console.log('\n📊 Summary:')
  console.log(`   • Company: ${company.name}`)
  console.log(`   • Users: ${users.length}`)
  console.log(`   • Client: ${client.name}`)
  console.log(`   • Projects: ${projects.length}`)
  console.log(`   • Materials: ${materials.length}`)
  console.log(`   • Suppliers: ${suppliers.length}`)
  console.log(`   • Inspections: ${projects.length} (with 6 photos each)`)
  console.log(`   • Estimates: ${projects.length} (with 8 line items each)`)
  console.log(`   • Purchase Orders: ${purchaseOrders.length}`)
  console.log(`   • Invoices: ${invoices.length}`)
  console.log(`   • Notifications: 3`)
  console.log(`   • Audit Logs: 3`)
  console.log(`   • Document Templates: 2`)
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })