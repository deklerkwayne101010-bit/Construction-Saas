#!/usr/bin/env node

/**
 * Health Check Script for Construction SaaS
 * Performs comprehensive health checks on all system components
 */

const https = require('https');
const http = require('http');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TIMEOUT = 10000; // 10 seconds

class HealthChecker {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.results = {
      overall: 'unknown',
      checks: [],
      timestamp: new Date().toISOString(),
      duration: 0
    };
  }

  async run() {
    const startTime = Date.now();

    console.log('🔍 Starting Construction SaaS Health Check...\n');

    try {
      // Basic health check
      await this.checkBasicHealth();

      // API endpoints check
      await this.checkAPIEndpoints();

      // Database connectivity
      await this.checkDatabase();

      // External services
      await this.checkExternalServices();

      // Performance metrics
      await this.checkPerformance();

      this.results.overall = this.results.checks.every(check => check.status === 'pass') ? 'healthy' : 'degraded';
      this.results.duration = Date.now() - startTime;

      this.printResults();

    } catch (error) {
      console.error('❌ Health check failed:', error.message);
      this.results.overall = 'unhealthy';
      this.results.error = error.message;
    }
  }

  async checkBasicHealth() {
    console.log('📊 Checking basic application health...');

    try {
      const response = await this.makeRequest('/api/health');
      const data = JSON.parse(response);

      this.results.checks.push({
        name: 'Application Health',
        status: data.status === 'healthy' ? 'pass' : 'fail',
        responseTime: data.responseTime,
        details: data
      });
    } catch (error) {
      this.results.checks.push({
        name: 'Application Health',
        status: 'fail',
        error: error.message
      });
    }
  }

  async checkAPIEndpoints() {
    console.log('🔗 Checking API endpoints...');

    const endpoints = [
      { path: '/api/companies', method: 'GET', description: 'Companies API' },
      { path: '/api/users', method: 'GET', description: 'Users API' },
      { path: '/api/projects', method: 'GET', description: 'Projects API' },
      { path: '/api/inspections', method: 'GET', description: 'Inspections API' },
      { path: '/api/estimates', method: 'GET', description: 'Estimates API' },
      { path: '/api/invoices', method: 'GET', description: 'Invoices API' },
    ];

    for (const endpoint of endpoints) {
      try {
        const startTime = Date.now();
        const response = await this.makeRequest(endpoint.path, endpoint.method);
        const responseTime = Date.now() - startTime;

        this.results.checks.push({
          name: endpoint.description,
          status: response ? 'pass' : 'fail',
          responseTime,
          method: endpoint.method,
          path: endpoint.path
        });
      } catch (error) {
        this.results.checks.push({
          name: endpoint.description,
          status: 'fail',
          error: error.message,
          method: endpoint.method,
          path: endpoint.path
        });
      }
    }
  }

  async checkDatabase() {
    console.log('🗄️  Checking database connectivity...');

    try {
      const response = await this.makeRequest('/api/health', 'POST');
      const data = JSON.parse(response);

      this.results.checks.push({
        name: 'Database Connectivity',
        status: data.services.database.status === 'healthy' ? 'pass' : 'fail',
        details: data.services.database
      });
    } catch (error) {
      this.results.checks.push({
        name: 'Database Connectivity',
        status: 'fail',
        error: error.message
      });
    }
  }

  async checkExternalServices() {
    console.log('🌐 Checking external services...');

    const services = [
      { name: 'Supabase', key: 'supabase' },
      { name: 'Storage', key: 'storage' },
      { name: 'Email Service', key: 'email' },
      { name: 'Payment Gateway', key: 'payments' }
    ];

    try {
      const response = await this.makeRequest('/api/health', 'POST');
      const data = JSON.parse(response);

      for (const service of services) {
        const serviceData = data.services[service.key];
        this.results.checks.push({
          name: `${service.name} Service`,
          status: serviceData && (serviceData.status === 'healthy' || serviceData.status === 'configured') ? 'pass' : 'fail',
          details: serviceData
        });
      }
    } catch (error) {
      for (const service of services) {
        this.results.checks.push({
          name: `${service.name} Service`,
          status: 'fail',
          error: error.message
        });
      }
    }
  }

  async checkPerformance() {
    console.log('⚡ Checking performance metrics...');

    try {
      const response = await this.makeRequest('/api/health');
      const data = JSON.parse(response);

      // Memory usage check
      const heapUsedMB = data.memory.heapUsed.replace('MB', '');
      const memoryStatus = parseInt(heapUsedMB) < 500 ? 'pass' : 'warn'; // Warning if > 500MB

      this.results.checks.push({
        name: 'Memory Usage',
        status: memoryStatus,
        details: data.memory
      });

      // Response time check
      const responseTimeStatus = data.responseTime < 1000 ? 'pass' : 'warn'; // Warning if > 1s

      this.results.checks.push({
        name: 'Response Time',
        status: responseTimeStatus,
        responseTime: data.responseTime
      });

    } catch (error) {
      this.results.checks.push({
        name: 'Performance Metrics',
        status: 'fail',
        error: error.message
      });
    }
  }

  async makeRequest(path, method = 'GET') {
    return new Promise((resolve, reject) => {
      const url = new URL(path, this.baseUrl);
      const client = url.protocol === 'https:' ? https : http;

      const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: method,
        timeout: TIMEOUT,
        headers: {
          'User-Agent': 'Construction-SaaS-Health-Check/1.0',
          'Accept': 'application/json'
        }
      };

      const req = client.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      req.end();
    });
  }

  printResults() {
    console.log('\n' + '='.repeat(60));
    console.log('🏥 CONSTRUCTION SAAS HEALTH CHECK RESULTS');
    console.log('='.repeat(60));

    console.log(`📅 Timestamp: ${this.results.timestamp}`);
    console.log(`⏱️  Duration: ${this.results.duration}ms`);
    console.log(`🏆 Overall Status: ${this.getStatusIcon(this.results.overall)} ${this.results.overall.toUpperCase()}`);

    console.log('\n📋 Detailed Results:');
    console.log('-'.repeat(60));

    this.results.checks.forEach((check, index) => {
      const icon = this.getStatusIcon(check.status);
      const responseTime = check.responseTime ? ` (${check.responseTime}ms)` : '';
      const error = check.error ? ` - ${check.error}` : '';

      console.log(`${index + 1}. ${icon} ${check.name}${responseTime}${error}`);

      if (check.details && typeof check.details === 'object') {
        Object.entries(check.details).forEach(([key, value]) => {
          console.log(`   └─ ${key}: ${value}`);
        });
      }
    });

    console.log('\n' + '='.repeat(60));

    if (this.results.overall === 'healthy') {
      console.log('✅ All systems operational!');
    } else {
      console.log('⚠️  Some systems may require attention.');
      process.exit(1);
    }
  }

  getStatusIcon(status) {
    switch (status) {
      case 'pass': return '✅';
      case 'fail': return '❌';
      case 'warn': return '⚠️';
      default: return '❓';
    }
  }
}

// Run the health check
if (require.main === module) {
  const checker = new HealthChecker(BASE_URL);
  checker.run().catch(console.error);
}

module.exports = HealthChecker;