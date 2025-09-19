import { prisma } from '@/lib/prisma'

// Cost calculation utilities
export class CostUtils {
  /**
   * Calculate total cost for a purchase order including taxes and discounts
   */
  static async calculatePurchaseOrderTotal(poId: number): Promise<{
    subtotal: number
    taxAmount: number
    discountAmount: number
    shippingAmount: number
    total: number
  }> {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { items: true }
    })

    if (!po) throw new Error('Purchase order not found')

    const subtotal = po.items.reduce((sum, item) => sum + item.total, 0)
    const taxAmount = po.tax_amount
    const discountAmount = po.discount_amount
    const shippingAmount = po.shipping_amount

    return {
      subtotal,
      taxAmount,
      discountAmount,
      shippingAmount,
      total: subtotal + taxAmount - discountAmount + shippingAmount
    }
  }

  /**
   * Calculate cost variance between budgeted and actual costs
   */
  static calculateCostVariance(
    budgetedAmount: number,
    actualAmount: number
  ): {
    varianceAmount: number
    variancePercent: number
    status: 'UNDER_BUDGET' | 'ON_BUDGET' | 'OVER_BUDGET'
  } {
    const varianceAmount = actualAmount - budgetedAmount
    const variancePercent = budgetedAmount > 0 ? (varianceAmount / budgetedAmount) * 100 : 0

    let status: 'UNDER_BUDGET' | 'ON_BUDGET' | 'OVER_BUDGET' = 'ON_BUDGET'
    if (varianceAmount < -0.01) status = 'UNDER_BUDGET'
    if (varianceAmount > 0.01) status = 'OVER_BUDGET'

    return {
      varianceAmount,
      variancePercent,
      status
    }
  }

  /**
   * Calculate supplier performance metrics
   */
  static async calculateSupplierPerformance(supplierId: number): Promise<{
    onTimeDeliveryRate: number
    qualityRating: number
    averageLeadTime: number
    totalOrders: number
    totalOrderValue: number
  }> {
    const orders = await prisma.purchaseOrder.findMany({
      where: { supplier_id: supplierId },
      include: { goods_receipts: true }
    })

    const totalOrders = orders.length
    const totalOrderValue = orders.reduce((sum, order) => sum + order.total_amount, 0)

    if (totalOrders === 0) {
      return {
        onTimeDeliveryRate: 0,
        qualityRating: 0,
        averageLeadTime: 0,
        totalOrders: 0,
        totalOrderValue: 0
      }
    }

    // Calculate on-time delivery rate
    const onTimeDeliveries = orders.filter(order => {
      const receipts = order.goods_receipts
      if (receipts.length === 0) return false

      const latestReceipt = receipts.sort((a, b) =>
        new Date(b.received_date).getTime() - new Date(a.received_date).getTime()
      )[0]

      return new Date(latestReceipt.received_date) <= new Date(order.required_date || order.order_date)
    }).length

    const onTimeDeliveryRate = (onTimeDeliveries / totalOrders) * 100

    // Calculate average lead time (simplified)
    const leadTimes = orders
      .filter(order => order.goods_receipts.length > 0)
      .map(order => {
        const receipt = order.goods_receipts[0]
        const orderDate = new Date(order.order_date)
        const receiptDate = new Date(receipt.received_date)
        return Math.max(0, receiptDate.getTime() - orderDate.getTime()) / (1000 * 60 * 60 * 24)
      })

    const averageLeadTime = leadTimes.length > 0
      ? leadTimes.reduce((sum, time) => sum + time, 0) / leadTimes.length
      : 0

    return {
      onTimeDeliveryRate,
      qualityRating: 4.0, // Placeholder - would need quality feedback system
      averageLeadTime,
      totalOrders,
      totalOrderValue
    }
  }

  /**
   * Calculate inventory turnover ratio
   */
  static calculateInventoryTurnover(
    costOfGoodsSold: number,
    averageInventory: number
  ): number {
    return averageInventory > 0 ? costOfGoodsSold / averageInventory : 0
  }

  /**
   * Calculate economic order quantity (EOQ)
   */
  static calculateEOQ(
    annualDemand: number,
    orderingCost: number,
    holdingCost: number
  ): number {
    if (annualDemand <= 0 || orderingCost <= 0 || holdingCost <= 0) return 0

    return Math.sqrt((2 * annualDemand * orderingCost) / holdingCost)
  }

  /**
   * Calculate reorder point
   */
  static calculateReorderPoint(
    averageDailyDemand: number,
    leadTimeDays: number,
    safetyStock: number = 0
  ): number {
    return (averageDailyDemand * leadTimeDays) + safetyStock
  }

  /**
   * Calculate budget utilization percentage
   */
  static calculateBudgetUtilization(
    spentAmount: number,
    totalBudget: number
  ): number {
    return totalBudget > 0 ? (spentAmount / totalBudget) * 100 : 0
  }

  /**
   * Calculate material cost trends
   */
  static async calculateMaterialCostTrends(materialId: number, months: number = 12): Promise<{
    averageCost: number
    costVariance: number
    trend: 'INCREASING' | 'DECREASING' | 'STABLE'
  }> {
    const startDate = new Date()
    startDate.setMonth(startDate.getMonth() - months)

    const transactions = await prisma.inventoryTransaction.findMany({
      where: {
        material_id: materialId,
        transaction_type: 'PURCHASE',
        created_at: {
          gte: startDate
        }
      },
      orderBy: {
        created_at: 'asc'
      }
    })

    if (transactions.length === 0) {
      return {
        averageCost: 0,
        costVariance: 0,
        trend: 'STABLE'
      }
    }

    const costs = transactions.map(t => t.unit_price || 0).filter(price => price > 0)
    const averageCost = costs.reduce((sum, cost) => sum + cost, 0) / costs.length

    // Calculate variance
    const variance = costs.length > 1
      ? costs.reduce((sum, cost) => sum + Math.pow(cost - averageCost, 2), 0) / (costs.length - 1)
      : 0

    // Determine trend (simplified)
    let trend: 'INCREASING' | 'DECREASING' | 'STABLE' = 'STABLE'
    if (costs.length >= 3) {
      const firstHalf = costs.slice(0, Math.floor(costs.length / 2))
      const secondHalf = costs.slice(Math.floor(costs.length / 2))

      const firstHalfAvg = firstHalf.reduce((sum, cost) => sum + cost, 0) / firstHalf.length
      const secondHalfAvg = secondHalf.reduce((sum, cost) => sum + cost, 0) / secondHalf.length

      const changePercent = ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100

      if (changePercent > 5) trend = 'INCREASING'
      else if (changePercent < -5) trend = 'DECREASING'
    }

    return {
      averageCost,
      costVariance: Math.sqrt(variance),
      trend
    }
  }
}

// Budget monitoring utilities
export class BudgetUtils {
  /**
   * Check if budget is exceeded
   */
  static async checkBudgetStatus(budgetId: number): Promise<{
    isExceeded: boolean
    utilizationPercent: number
    remainingBudget: number
  }> {
    const budget = await prisma.budget.findUnique({
      where: { id: budgetId },
      include: { budget_items: true }
    })

    if (!budget) throw new Error('Budget not found')

    const totalSpent = budget.spent_amount
    const totalBudget = budget.total_budget
    const utilizationPercent = CostUtils.calculateBudgetUtilization(totalSpent, totalBudget)
    const remainingBudget = totalBudget - totalSpent

    return {
      isExceeded: totalSpent > totalBudget,
      utilizationPercent,
      remainingBudget
    }
  }

  /**
   * Get budget alerts
   */
  static async getBudgetAlerts(companyId: number): Promise<{
    critical: any[]
    warning: any[]
    info: any[]
  }> {
    const budgets = await prisma.budget.findMany({
      where: { company_id: companyId },
      include: { project: true }
    })

    const alerts = {
      critical: [] as any[],
      warning: [] as any[],
      info: [] as any[]
    }

    for (const budget of budgets) {
      const status = await this.checkBudgetStatus(budget.id)

      if (status.isExceeded) {
        alerts.critical.push({
          budget,
          status,
          message: `Budget exceeded by ${(status.utilizationPercent - 100).toFixed(1)}%`
        })
      } else if (status.utilizationPercent > 90) {
        alerts.warning.push({
          budget,
          status,
          message: `Budget utilization at ${status.utilizationPercent.toFixed(1)}%`
        })
      } else if (status.utilizationPercent > 75) {
        alerts.info.push({
          budget,
          status,
          message: `Budget utilization at ${status.utilizationPercent.toFixed(1)}%`
        })
      }
    }

    return alerts
  }
}

// Inventory management utilities
export class InventoryUtils {
  /**
   * Update material stock levels
   */
  static async updateStockLevel(
    materialId: number,
    quantity: number,
    transactionType: 'PURCHASE' | 'SALE' | 'ADJUSTMENT' | 'RETURN',
    referenceId?: number,
    referenceType?: string,
    notes?: string
  ): Promise<void> {
    const material = await prisma.material.findUnique({
      where: { id: materialId }
    })

    if (!material) throw new Error('Material not found')

    // Calculate new stock level
    let quantityChange = quantity
    if (transactionType === 'SALE' || transactionType === 'ADJUSTMENT') {
      quantityChange = -quantity
    }

    const newStockLevel = material.current_stock + quantityChange

    // Update material stock
    await prisma.material.update({
      where: { id: materialId },
      data: { current_stock: newStockLevel }
    })

    // Record transaction
    await prisma.inventoryTransaction.create({
      data: {
        company_id: material.company_id,
        material_id: materialId,
        transaction_type: transactionType as any,
        quantity: quantityChange,
        total_value: quantity * (material.unit_price || 0),
        reference_id: referenceId,
        reference_type: referenceType,
        notes
      }
    })
  }

  /**
   * Get low stock alerts
   */
  static async getLowStockAlerts(companyId: number): Promise<any[]> {
    const materials = await prisma.material.findMany({
      where: {
        company_id: companyId,
        is_active: true,
        current_stock: {
          lte: prisma.material.fields.reorder_point
        }
      },
      include: {
        supplier: true
      }
    })

    return materials.map(material => ({
      material,
      currentStock: material.current_stock,
      reorderPoint: material.reorder_point || 0,
      shortage: Math.max(0, (material.reorder_point || 0) - material.current_stock)
    }))
  }

  /**
   * Calculate inventory value
   */
  static async calculateInventoryValue(companyId: number): Promise<{
    totalValue: number
    byCategory: Record<string, number>
    topValueItems: any[]
  }> {
    const materials = await prisma.material.findMany({
      where: {
        company_id: companyId,
        is_active: true,
        current_stock: { gt: 0 }
      }
    })

    const totalValue = materials.reduce((sum, material) =>
      sum + (material.current_stock * material.unit_price), 0
    )

    const byCategory = materials.reduce((acc, material) => {
      const category = material.category || 'Uncategorized'
      acc[category] = (acc[category] || 0) + (material.current_stock * material.unit_price)
      return acc
    }, {} as Record<string, number>)

    const topValueItems = materials
      .map(material => ({
        ...material,
        totalValue: material.current_stock * material.unit_price
      }))
      .sort((a, b) => b.totalValue - a.totalValue)
      .slice(0, 10)

    return {
      totalValue,
      byCategory,
      topValueItems
    }
  }
}