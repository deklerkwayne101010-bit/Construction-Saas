-- Compliance Schema for POPIA and Audit Logging
-- Run this script in Supabase SQL Editor to add compliance features

-- Create enums for compliance
CREATE TYPE consent_type AS ENUM (
  'DATA_PROCESSING',
  'PHOTO_STORAGE',
  'MARKETING_COMMUNICATIONS',
  'THIRD_PARTY_SHARING',
  'ANALYTICS_TRACKING'
);

CREATE TYPE consent_status AS ENUM (
  'GRANTED',
  'REVOKED',
  'EXPIRED',
  'PENDING'
);

CREATE TYPE data_retention_type AS ENUM (
  'CLIENT_DATA',
  'INSPECTION_PHOTOS',
  'FINANCIAL_RECORDS',
  'AUDIT_LOGS',
  'USER_ACTIVITY'
);

-- Create consent_records table
CREATE TABLE consent_records (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  client_id BIGINT REFERENCES clients(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  consent_type consent_type NOT NULL,
  status consent_status NOT NULL DEFAULT 'PENDING',
  granted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  ip_address INET,
  user_agent TEXT,
  consent_text TEXT NOT NULL,
  purpose TEXT NOT NULL,
  data_categories JSONB,
  lawful_basis TEXT,
  third_parties JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create privacy_policies table
CREATE TABLE privacy_policies (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  summary TEXT,
  effective_date TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  requires_consent BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, version)
);

-- Create data_retention_policies table
CREATE TABLE data_retention_policies (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  data_type data_retention_type NOT NULL,
  retention_period_months INTEGER NOT NULL,
  description TEXT NOT NULL,
  legal_basis TEXT,
  auto_delete BOOLEAN NOT NULL DEFAULT TRUE,
  last_cleanup_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, data_type)
);

-- Create indexes for performance
CREATE INDEX idx_consent_records_company_id ON consent_records(company_id);
CREATE INDEX idx_consent_records_client_id ON consent_records(client_id);
CREATE INDEX idx_consent_records_user_id ON consent_records(user_id);
CREATE INDEX idx_consent_records_consent_type ON consent_records(consent_type);
CREATE INDEX idx_consent_records_status ON consent_records(status);

CREATE INDEX idx_privacy_policies_company_id ON privacy_policies(company_id);
CREATE INDEX idx_privacy_policies_is_active ON privacy_policies(is_active);

CREATE INDEX idx_data_retention_policies_company_id ON data_retention_policies(company_id);
CREATE INDEX idx_data_retention_policies_data_type ON data_retention_policies(data_type);
CREATE INDEX idx_data_retention_policies_is_active ON data_retention_policies(is_active);

-- Enable Row Level Security
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE privacy_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_retention_policies ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for multi-tenant data isolation
CREATE POLICY "Users can view consent records from their company" ON consent_records
  FOR SELECT USING (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "Users can insert consent records for their company" ON consent_records
  FOR INSERT WITH CHECK (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "Users can update consent records from their company" ON consent_records
  FOR UPDATE USING (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "Users can view privacy policies from their company" ON privacy_policies
  FOR SELECT USING (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "Users can manage privacy policies for their company" ON privacy_policies
  FOR ALL USING (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "Users can view data retention policies from their company" ON data_retention_policies
  FOR SELECT USING (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "Users can manage data retention policies for their company" ON data_retention_policies
  FOR ALL USING (company_id IN (
    SELECT company_id FROM users WHERE id = auth.uid()
  ));

-- Insert default data retention policies
INSERT INTO data_retention_policies (
  company_id,
  data_type,
  retention_period_months,
  description,
  legal_basis,
  auto_delete,
  is_active,
  created_by
) SELECT
  c.id,
  'CLIENT_DATA'::data_retention_type,
  84, -- 7 years for client data (POPIA requirement)
  'Client personal information and project data',
  'POPIA Section 14 - Data subject rights and legitimate processing',
  true,
  true,
  u.id
FROM companies c
CROSS JOIN users u
WHERE u.company_id = c.id
AND u.role = 'OWNER'
LIMIT 1;

INSERT INTO data_retention_policies (
  company_id,
  data_type,
  retention_period_months,
  description,
  legal_basis,
  auto_delete,
  is_active,
  created_by
) SELECT
  c.id,
  'INSPECTION_PHOTOS'::data_retention_type,
  120, -- 10 years for inspection photos
  'Construction inspection photographs and documentation',
  'Construction industry standards and legal requirements',
  true,
  true,
  u.id
FROM companies c
CROSS JOIN users u
WHERE u.company_id = c.id
AND u.role = 'OWNER'
LIMIT 1;

INSERT INTO data_retention_policies (
  company_id,
  data_type,
  retention_period_months,
  description,
  legal_basis,
  auto_delete,
  is_active,
  created_by
) SELECT
  c.id,
  'FINANCIAL_RECORDS'::data_retention_type,
  60, -- 5 years for financial records
  'Invoices, payments, and financial transactions',
  'Tax Act and accounting standards',
  true,
  true,
  u.id
FROM companies c
CROSS JOIN users u
WHERE u.company_id = c.id
AND u.role = 'OWNER'
LIMIT 1;

INSERT INTO data_retention_policies (
  company_id,
  data_type,
  retention_period_months,
  description,
  legal_basis,
  auto_delete,
  is_active,
  created_by
) SELECT
  c.id,
  'AUDIT_LOGS'::data_retention_type,
  84, -- 7 years for audit logs
  'System audit logs and access records',
  'POPIA compliance and security requirements',
  true,
  true,
  u.id
FROM companies c
CROSS JOIN users u
WHERE u.company_id = c.id
AND u.role = 'OWNER'
LIMIT 1;

INSERT INTO data_retention_policies (
  company_id,
  data_type,
  retention_period_months,
  description,
  legal_basis,
  auto_delete,
  is_active,
  created_by
) SELECT
  c.id,
  'USER_ACTIVITY'::data_retention_type,
  36, -- 3 years for user activity logs
  'User login and activity tracking',
  'Security and compliance requirements',
  true,
  true,
  u.id
FROM companies c
CROSS JOIN users u
WHERE u.company_id = c.id
AND u.role = 'OWNER'
LIMIT 1;

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_consent_records_updated_at
  BEFORE UPDATE ON consent_records
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_privacy_policies_updated_at
  BEFORE UPDATE ON privacy_policies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_data_retention_policies_updated_at
  BEFORE UPDATE ON data_retention_policies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();