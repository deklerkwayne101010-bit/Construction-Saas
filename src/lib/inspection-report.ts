import { Inspection, InspectionFinding, InspectionPhoto, Company, Project, User } from '@/types/entities'
import { formatGPSCoordinates, getAccuracyLevel } from './gps-utils'

export interface ReportTemplate {
  companyName: string
  companyLogo?: string
  primaryColor: string
  secondaryColor: string
  fontFamily: string
}

export interface InspectionReportData {
  inspection: Inspection
  findings: InspectionFinding[]
  photos: InspectionPhoto[]
  company: Company
  project: Project
  inspector: User
  template: ReportTemplate
}

/**
 * Generate HTML content for inspection report
 */
export function generateInspectionReportHTML(data: InspectionReportData): string {
  const { inspection, findings, photos, company, project, inspector, template } = data

  const findingsBySeverity = findings.reduce((acc, finding) => {
    if (!acc[finding.severity]) acc[finding.severity] = []
    acc[finding.severity].push(finding)
    return acc
  }, {} as Record<string, InspectionFinding[]>)

  const totalFindings = findings.length
  const openFindings = findings.filter(f => f.status === 'OPEN').length
  const criticalFindings = findings.filter(f => f.severity === 'CRITICAL').length

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Inspection Report - ${project.name}</title>
      <style>
        ${getReportStyles(template)}
      </style>
    </head>
    <body>
      <div class="report-container">
        ${generateReportHeader(company, project, inspection, inspector, template)}
        ${generateInspectionSummary(inspection, totalFindings, openFindings, criticalFindings)}
        ${generateFindingsSection(findingsBySeverity)}
        ${generatePhotosSection(photos)}
        ${generateRecommendationsSection(findings)}
        ${generateReportFooter(company)}
      </div>
    </body>
    </html>
  `
}

/**
 * Generate report header
 */
function generateReportHeader(
  company: Company,
  project: Project,
  inspection: Inspection,
  inspector: User,
  template: ReportTemplate
): string {
  return `
    <div class="header">
      <div class="header-left">
        <h1 class="company-name">${company.name}</h1>
        <p class="report-title">Inspection Report</p>
      </div>
      <div class="header-right">
        <div class="report-info">
          <p><strong>Report Date:</strong> ${new Date().toLocaleDateString()}</p>
          <p><strong>Inspection Date:</strong> ${new Date(inspection.scheduled_date).toLocaleDateString()}</p>
          <p><strong>Inspector:</strong> ${inspector.name}</p>
        </div>
      </div>
    </div>

    <div class="project-info">
      <h2>Project Information</h2>
      <div class="info-grid">
        <div class="info-item">
          <strong>Project:</strong> ${project.name}
        </div>
        <div class="info-item">
          <strong>Status:</strong> ${project.status}
        </div>
        <div class="info-item">
          <strong>Address:</strong> ${project.site?.address || 'N/A'}
        </div>
        <div class="info-item">
          <strong>Budget:</strong> ${project.budget ? `$${project.budget.toLocaleString()}` : 'N/A'}
        </div>
      </div>
    </div>

    ${inspection.latitude && inspection.longitude ? `
      <div class="location-info">
        <h3>Inspection Location</h3>
        <p><strong>Coordinates:</strong> ${formatGPSCoordinates({
          latitude: inspection.latitude,
          longitude: inspection.longitude,
          accuracy: inspection.accuracy
        })}</p>
        ${inspection.accuracy ? `<p><strong>GPS Accuracy:</strong> ${getAccuracyLevel(inspection.accuracy)}</p>` : ''}
      </div>
    ` : ''}
  `
}

/**
 * Generate inspection summary
 */
function generateInspectionSummary(
  inspection: Inspection,
  totalFindings: number,
  openFindings: number,
  criticalFindings: number
): string {
  const completionStatus = inspection.status === 'COMPLETED' ? 'Completed' : 'In Progress'

  return `
    <div class="summary-section">
      <h2>Inspection Summary</h2>
      <div class="summary-grid">
        <div class="summary-card">
          <div class="summary-number">${totalFindings}</div>
          <div class="summary-label">Total Findings</div>
        </div>
        <div class="summary-card">
          <div class="summary-number">${openFindings}</div>
          <div class="summary-label">Open Findings</div>
        </div>
        <div class="summary-card">
          <div class="summary-number">${criticalFindings}</div>
          <div class="summary-label">Critical Issues</div>
        </div>
        <div class="summary-card">
          <div class="summary-status status-${inspection.status.toLowerCase()}">${completionStatus}</div>
          <div class="summary-label">Status</div>
        </div>
      </div>

      ${inspection.notes ? `
        <div class="notes-section">
          <h3>Inspection Notes</h3>
          <p>${inspection.notes}</p>
        </div>
      ` : ''}
    </div>
  `
}

/**
 * Generate findings section
 */
function generateFindingsSection(findingsBySeverity: Record<string, InspectionFinding[]>): string {
  const severityOrder = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']

  return `
    <div class="findings-section">
      <h2>Inspection Findings</h2>
      ${severityOrder.map(severity => {
        const findings = findingsBySeverity[severity] || []
        if (findings.length === 0) return ''

        return `
          <div class="severity-section">
            <h3 class="severity-${severity.toLowerCase()}">${severity} Priority (${findings.length})</h3>
            ${findings.map(finding => `
              <div class="finding-card">
                <div class="finding-header">
                  <span class="finding-status status-${finding.status.toLowerCase()}">${finding.status}</span>
                  ${finding.area ? `<span class="finding-area">${finding.area}</span>` : ''}
                </div>
                <div class="finding-content">
                  <p class="finding-description">${finding.description}</p>
                  ${finding.measurements ? `
                    <div class="finding-measurements">
                      <strong>Measurements:</strong>
                      <pre>${JSON.stringify(finding.measurements, null, 2)}</pre>
                    </div>
                  ` : ''}
                </div>
                <div class="finding-meta">
                  <span>Created: ${new Date(finding.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            `).join('')}
          </div>
        `
      }).join('')}
    </div>
  `
}

/**
 * Generate photos section
 */
function generatePhotosSection(photos: InspectionPhoto[]): string {
  if (photos.length === 0) return ''

  return `
    <div class="photos-section">
      <h2>Inspection Photos (${photos.length})</h2>
      <div class="photos-grid">
        ${photos.map(photo => `
          <div class="photo-item">
            <img src="${photo.url}" alt="${photo.original_name}" />
            <div class="photo-info">
              <p><strong>Original:</strong> ${photo.original_name}</p>
              <p><strong>Size:</strong> ${(photo.size / 1024).toFixed(1)} KB</p>
              ${photo.latitude && photo.longitude ? `
                <p><strong>Location:</strong> ${formatGPSCoordinates({
                  latitude: photo.latitude,
                  longitude: photo.longitude,
                  accuracy: photo.accuracy
                })}</p>
              ` : ''}
              ${photo.finding_id ? `<p><strong>Finding:</strong> #${photo.finding_id}</p>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `
}

/**
 * Generate recommendations section
 */
function generateRecommendationsSection(findings: InspectionFinding[]): string {
  const criticalFindings = findings.filter(f => f.severity === 'CRITICAL' && f.status === 'OPEN')
  const highFindings = findings.filter(f => f.severity === 'HIGH' && f.status === 'OPEN')

  if (criticalFindings.length === 0 && highFindings.length === 0) {
    return `
      <div class="recommendations-section">
        <h2>Recommendations</h2>
        <div class="recommendation-card recommendation-good">
          <p>✅ All critical and high-priority findings have been addressed. Regular maintenance inspections are recommended to maintain quality standards.</p>
        </div>
      </div>
    `
  }

  return `
    <div class="recommendations-section">
      <h2>Recommendations</h2>

      ${criticalFindings.length > 0 ? `
        <div class="recommendation-card recommendation-critical">
          <h3>🚨 Critical Issues Requiring Immediate Attention</h3>
          <ul>
            ${criticalFindings.map(finding => `<li>${finding.description}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${highFindings.length > 0 ? `
        <div class="recommendation-card recommendation-high">
          <h3>⚠️ High Priority Issues</h3>
          <ul>
            ${highFindings.map(finding => `<li>${finding.description}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      <div class="recommendation-card recommendation-info">
        <h3>📋 Next Steps</h3>
        <ul>
          <li>Schedule follow-up inspection within 30 days</li>
          <li>Address all open findings according to priority</li>
          <li>Document all corrective actions taken</li>
          <li>Update project documentation with findings</li>
        </ul>
      </div>
    </div>
  `
}

/**
 * Generate report footer
 */
function generateReportFooter(company: Company): string {
  return `
    <div class="footer">
      <div class="footer-content">
        <p><strong>${company.name}</strong></p>
        ${company.address ? `<p>${company.address}</p>` : ''}
        <div class="contact-info">
          ${company.phone ? `<span>Phone: ${company.phone}</span>` : ''}
          ${company.email ? `<span>Email: ${company.email}</span>` : ''}
        </div>
        <p class="disclaimer">This report was generated automatically on ${new Date().toLocaleString()}</p>
      </div>
    </div>
  `
}

/**
 * Get CSS styles for the report
 */
function getReportStyles(template: ReportTemplate): string {
  return `
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: ${template.fontFamily}, sans-serif;
      line-height: 1.6;
      color: #333;
      background-color: #f8f9fa;
    }

    .report-container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      box-shadow: 0 0 20px rgba(0,0,0,0.1);
    }

    .header {
      background: linear-gradient(135deg, ${template.primaryColor}, ${template.secondaryColor});
      color: white;
      padding: 30px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .company-name {
      font-size: 2.5em;
      font-weight: bold;
      margin-bottom: 5px;
    }

    .report-title {
      font-size: 1.2em;
      opacity: 0.9;
    }

    .report-info p {
      margin: 5px 0;
    }

    .project-info, .location-info, .summary-section, .findings-section, .photos-section, .recommendations-section {
      padding: 30px;
      border-bottom: 1px solid #eee;
    }

    h2 {
      color: ${template.primaryColor};
      margin-bottom: 20px;
      font-size: 1.8em;
    }

    h3 {
      color: ${template.secondaryColor};
      margin-bottom: 15px;
      font-size: 1.4em;
    }

    .info-grid, .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }

    .info-item, .summary-card {
      background: #f8f9fa;
      padding: 15px;
      border-radius: 8px;
      border-left: 4px solid ${template.primaryColor};
    }

    .summary-number {
      font-size: 2em;
      font-weight: bold;
      color: ${template.primaryColor};
    }

    .summary-label {
      color: #666;
      margin-top: 5px;
    }

    .summary-status {
      font-size: 1.2em;
      font-weight: bold;
      padding: 5px 10px;
      border-radius: 4px;
      display: inline-block;
    }

    .status-completed { background: #d4edda; color: #155724; }
    .status-in_progress { background: #fff3cd; color: #856404; }
    .status-scheduled { background: #cce7ff; color: #004085; }

    .severity-critical { color: #dc3545; }
    .severity-high { color: #fd7e14; }
    .severity-medium { color: #ffc107; }
    .severity-low { color: #28a745; }

    .finding-card {
      background: #f8f9fa;
      border: 1px solid #dee2e6;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 15px;
    }

    .finding-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }

    .finding-status {
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 0.9em;
      font-weight: bold;
    }

    .status-open { background: #f8d7da; color: #721c24; }
    .status-closed { background: #d4edda; color: #155724; }

    .finding-area {
      background: ${template.secondaryColor};
      color: white;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 0.8em;
    }

    .finding-description {
      margin-bottom: 10px;
      font-size: 1.1em;
    }

    .finding-measurements pre {
      background: #f1f3f4;
      padding: 10px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 0.9em;
      overflow-x: auto;
    }

    .finding-meta {
      font-size: 0.9em;
      color: #666;
      margin-top: 10px;
    }

    .photos-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 20px;
    }

    .photo-item {
      border: 1px solid #dee2e6;
      border-radius: 8px;
      overflow: hidden;
      background: white;
    }

    .photo-item img {
      width: 100%;
      height: 200px;
      object-fit: cover;
    }

    .photo-info {
      padding: 15px;
    }

    .photo-info p {
      margin: 5px 0;
      font-size: 0.9em;
    }

    .recommendation-card {
      background: #f8f9fa;
      border: 1px solid #dee2e6;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 15px;
    }

    .recommendation-good {
      border-left: 4px solid #28a745;
      background: #d4edda;
    }

    .recommendation-critical {
      border-left: 4px solid #dc3545;
      background: #f8d7da;
    }

    .recommendation-high {
      border-left: 4px solid #fd7e14;
      background: #fff3cd;
    }

    .recommendation-info {
      border-left: 4px solid #17a2b8;
      background: #d1ecf1;
    }

    .recommendation-card ul {
      margin: 10px 0 0 20px;
    }

    .recommendation-card li {
      margin: 5px 0;
    }

    .footer {
      background: #f8f9fa;
      padding: 30px;
      text-align: center;
      border-top: 1px solid #dee2e6;
    }

    .footer-content p {
      margin: 5px 0;
    }

    .contact-info {
      margin: 15px 0;
    }

    .contact-info span {
      margin: 0 15px;
    }

    .disclaimer {
      font-size: 0.9em;
      color: #666;
      margin-top: 20px;
    }

    @media print {
      body {
        background: white;
      }

      .report-container {
        box-shadow: none;
      }
    }
  `
}

/**
 * Export report data for external processing
 */
export function exportInspectionReportData(data: InspectionReportData): any {
  return {
    metadata: {
      generatedAt: new Date().toISOString(),
      company: data.company.name,
      project: data.project.name,
      inspector: data.inspector.name
    },
    inspection: {
      id: data.inspection.id,
      scheduledDate: data.inspection.scheduled_date,
      completedDate: data.inspection.completed_date,
      status: data.inspection.status,
      notes: data.inspection.notes,
      location: data.inspection.latitude && data.inspection.longitude ? {
        latitude: data.inspection.latitude,
        longitude: data.inspection.longitude,
        accuracy: data.inspection.accuracy
      } : null
    },
    summary: {
      totalFindings: data.findings.length,
      openFindings: data.findings.filter(f => f.status === 'OPEN').length,
      criticalFindings: data.findings.filter(f => f.severity === 'CRITICAL').length,
      findingsBySeverity: data.findings.reduce((acc, finding) => {
        acc[finding.severity] = (acc[finding.severity] || 0) + 1
        return acc
      }, {} as Record<string, number>)
    },
    findings: data.findings.map(finding => ({
      id: finding.id,
      description: finding.description,
      severity: finding.severity,
      status: finding.status,
      area: finding.area,
      measurements: finding.measurements,
      createdAt: finding.created_at
    })),
    photos: data.photos.map(photo => ({
      id: photo.id,
      filename: photo.filename,
      originalName: photo.original_name,
      url: photo.url,
      size: photo.size,
      location: photo.latitude && photo.longitude ? {
        latitude: photo.latitude,
        longitude: photo.longitude,
        accuracy: photo.accuracy
      } : null,
      findingId: photo.finding_id
    }))
  }
}