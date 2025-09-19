import { prisma } from './prisma'
import crypto from 'crypto'

// Payment gateway types
export interface PaymentGatewayConfig {
  gateway: 'PAYFAST' | 'PAYSTACK'
  apiKey?: string
  secretKey?: string
  merchantId?: string
  testMode: boolean
}

export interface PaymentData {
  amount: number
  currency: string
  invoiceId: number
  description: string
  customerEmail?: string
  customerName?: string
  returnUrl?: string
  cancelUrl?: string
}

// PayFast integration
export class PayFastService {
  private config: PaymentGatewayConfig

  constructor(config: PaymentGatewayConfig) {
    this.config = config
  }

  async createPayment(paymentData: PaymentData): Promise<any> {
    const merchantId = this.config.merchantId
    const merchantKey = this.config.apiKey

    if (!merchantId || !merchantKey) {
      throw new Error('PayFast configuration incomplete')
    }

    const data = {
      merchant_id: merchantId,
      merchant_key: merchantKey,
      return_url: paymentData.returnUrl || `${process.env.NEXTAUTH_URL}/payment/success`,
      cancel_url: paymentData.cancelUrl || `${process.env.NEXTAUTH_URL}/payment/cancel`,
      notify_url: `${process.env.NEXTAUTH_URL}/api/payments/webhook/payfast`,
      name_first: paymentData.customerName?.split(' ')[0] || '',
      name_last: paymentData.customerName?.split(' ').slice(1).join(' ') || '',
      email_address: paymentData.customerEmail || '',
      m_payment_id: `INV-${paymentData.invoiceId}`,
      amount: paymentData.amount.toFixed(2),
      item_name: paymentData.description,
      item_description: paymentData.description,
      custom_str1: paymentData.invoiceId.toString(),
      custom_str2: 'invoice_payment'
    }

    // Generate signature
    const signature = this.generatePayFastSignature(data, merchantKey)

    return {
      ...data,
      signature,
      paymentUrl: this.config.testMode
        ? 'https://sandbox.payfast.co.za/eng/process'
        : 'https://www.payfast.co.za/eng/process'
    }
  }

  private generatePayFastSignature(data: any, passphrase: string): string {
    // Sort parameters alphabetically
    const sortedKeys = Object.keys(data).sort()
    let signatureString = ''

    sortedKeys.forEach(key => {
      if (data[key] !== '' && data[key] !== null && key !== 'signature') {
        signatureString += `${key}=${encodeURIComponent(data[key].toString().trim())}&`
      }
    })

    // Remove last &
    signatureString = signatureString.slice(0, -1)

    // Add passphrase if provided
    if (passphrase) {
      signatureString += `&passphrase=${encodeURIComponent(passphrase)}`
    }

    return crypto.createHash('md5').update(signatureString).digest('hex')
  }

  async verifyPayment(notification: any): Promise<boolean> {
    const merchantKey = this.config.apiKey
    if (!merchantKey) return false

    const signature = this.generatePayFastSignature(notification, merchantKey)
    return signature === notification.signature
  }
}

// Paystack integration
export class PaystackService {
  private config: PaymentGatewayConfig

  constructor(config: PaymentGatewayConfig) {
    this.config = config
  }

  async createPayment(paymentData: PaymentData): Promise<any> {
    const secretKey = this.config.secretKey

    if (!secretKey) {
      throw new Error('Paystack configuration incomplete')
    }

    const baseUrl = this.config.testMode
      ? 'https://api.paystack.co'
      : 'https://api.paystack.co'

    const response = await fetch(`${baseUrl}/transaction/initialize`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${secretKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Math.round(paymentData.amount * 100), // Convert to kobo
        currency: paymentData.currency,
        email: paymentData.customerEmail,
        reference: `INV-${paymentData.invoiceId}-${Date.now()}`,
        callback_url: paymentData.returnUrl || `${process.env.NEXTAUTH_URL}/payment/success`,
        metadata: {
          invoice_id: paymentData.invoiceId,
          custom_fields: [
            {
              display_name: 'Invoice',
              variable_name: 'invoice',
              value: `INV-${paymentData.invoiceId}`
            }
          ]
        }
      })
    })

    if (!response.ok) {
      throw new Error('Failed to initialize Paystack payment')
    }

    const result = await response.json()
    return result.data
  }

  async verifyPayment(reference: string): Promise<any> {
    const secretKey = this.config.secretKey
    if (!secretKey) throw new Error('Paystack configuration incomplete')

    const baseUrl = this.config.testMode
      ? 'https://api.paystack.co'
      : 'https://api.paystack.co'

    const response = await fetch(`${baseUrl}/transaction/verify/${reference}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${secretKey}`
      }
    })

    if (!response.ok) {
      throw new Error('Failed to verify Paystack payment')
    }

    const result = await response.json()
    return result.data
  }
}

// Main payment service
export class PaymentService {
  static async getGatewayConfig(companyId: number, gateway: 'PAYFAST' | 'PAYSTACK'): Promise<PaymentGatewayConfig | null> {
    const config = await prisma.paymentGatewayConfig.findFirst({
      where: {
        company_id: companyId,
        gateway,
        is_active: true
      }
    })

    if (!config) return null

    return {
      gateway,
      apiKey: config.api_key || undefined,
      secretKey: config.secret_key || undefined,
      merchantId: config.merchant_id || undefined,
      testMode: config.test_mode
    }
  }

  static async processPayment(
    companyId: number,
    gateway: 'PAYFAST' | 'PAYSTACK',
    paymentData: PaymentData
  ): Promise<any> {
    const config = await this.getGatewayConfig(companyId, gateway)

    if (!config) {
      throw new Error(`${gateway} not configured for this company`)
    }

    switch (gateway) {
      case 'PAYFAST':
        const payfast = new PayFastService(config)
        return await payfast.createPayment(paymentData)

      case 'PAYSTACK':
        const paystack = new PaystackService(config)
        return await paystack.createPayment(paymentData)

      default:
        throw new Error('Unsupported payment gateway')
    }
  }

  static async verifyPayment(
    companyId: number,
    gateway: 'PAYFAST' | 'PAYSTACK',
    verificationData: any
  ): Promise<any> {
    const config = await this.getGatewayConfig(companyId, gateway)

    if (!config) {
      throw new Error(`${gateway} not configured for this company`)
    }

    switch (gateway) {
      case 'PAYFAST':
        const payfast = new PayFastService(config)
        return await payfast.verifyPayment(verificationData)

      case 'PAYSTACK':
        const paystack = new PaystackService(config)
        return await paystack.verifyPayment(verificationData.reference)

      default:
        throw new Error('Unsupported payment gateway')
    }
  }
}

// Utility functions
export function formatCurrency(amount: number, currency: string = 'ZAR'): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency
  }).format(amount)
}

export function generatePaymentReference(invoiceId: number): string {
  return `PAY-${invoiceId}-${Date.now()}`
}