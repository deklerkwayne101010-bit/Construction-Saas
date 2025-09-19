-- Row Level Security (RLS) Policies for Construction SaaS
-- Run this script in Supabase SQL Editor after running Prisma migrations
-- These policies ensure multi-tenant data isolation

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE inspection_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE estimates ENABLE ROW LEVEL SECURITY;
ALTER TABLE estimate_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE variation_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE po_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE goods_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE snags ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to get user's company_id from JWT
CREATE OR REPLACE FUNCTION auth.get_company_id()
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT (auth.jwt() ->> 'company_id')::integer;
$$;

-- Companies table policies (users can only see their own company)
CREATE POLICY "Users can view their own company" ON companies
  FOR SELECT USING (id = auth.get_company_id());

CREATE POLICY "Users can update their own company" ON companies
  FOR UPDATE USING (id = auth.get_company_id());

-- Users table policies
CREATE POLICY "Users can view users from their company" ON users
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert users into their company" ON users
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update users from their company" ON users
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete users from their company" ON users
  FOR DELETE USING (company_id = auth.get_company_id());

-- Clients table policies
CREATE POLICY "Users can view clients from their company" ON clients
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert clients into their company" ON clients
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update clients from their company" ON clients
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete clients from their company" ON clients
  FOR DELETE USING (company_id = auth.get_company_id());

-- Sites table policies
CREATE POLICY "Users can view sites from their company" ON sites
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert sites into their company" ON sites
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update sites from their company" ON sites
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete sites from their company" ON sites
  FOR DELETE USING (company_id = auth.get_company_id());

-- Projects table policies
CREATE POLICY "Users can view projects from their company" ON projects
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert projects into their company" ON projects
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update projects from their company" ON projects
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete projects from their company" ON projects
  FOR DELETE USING (company_id = auth.get_company_id());

-- Inspections table policies
CREATE POLICY "Users can view inspections from their company" ON inspections
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert inspections into their company" ON inspections
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update inspections from their company" ON inspections
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete inspections from their company" ON inspections
  FOR DELETE USING (company_id = auth.get_company_id());

-- Inspection findings table policies
CREATE POLICY "Users can view inspection findings from their company" ON inspection_findings
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert inspection findings into their company" ON inspection_findings
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update inspection findings from their company" ON inspection_findings
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete inspection findings from their company" ON inspection_findings
  FOR DELETE USING (company_id = auth.get_company_id());

-- Estimates table policies
CREATE POLICY "Users can view estimates from their company" ON estimates
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert estimates into their company" ON estimates
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update estimates from their company" ON estimates
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete estimates from their company" ON estimates
  FOR DELETE USING (company_id = auth.get_company_id());

-- Estimate line items table policies
CREATE POLICY "Users can view estimate line items from their company" ON estimate_line_items
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert estimate line items into their company" ON estimate_line_items
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update estimate line items from their company" ON estimate_line_items
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete estimate line items from their company" ON estimate_line_items
  FOR DELETE USING (company_id = auth.get_company_id());

-- Approvals table policies
CREATE POLICY "Users can view approvals from their company" ON approvals
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert approvals into their company" ON approvals
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update approvals from their company" ON approvals
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete approvals from their company" ON approvals
  FOR DELETE USING (company_id = auth.get_company_id());

-- Variation orders table policies
CREATE POLICY "Users can view variation orders from their company" ON variation_orders
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert variation orders into their company" ON variation_orders
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update variation orders from their company" ON variation_orders
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete variation orders from their company" ON variation_orders
  FOR DELETE USING (company_id = auth.get_company_id());

-- Schedules table policies
CREATE POLICY "Users can view schedules from their company" ON schedules
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert schedules into their company" ON schedules
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update schedules from their company" ON schedules
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete schedules from their company" ON schedules
  FOR DELETE USING (company_id = auth.get_company_id());

-- Tasks table policies
CREATE POLICY "Users can view tasks from their company" ON tasks
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert tasks into their company" ON tasks
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update tasks from their company" ON tasks
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete tasks from their company" ON tasks
  FOR DELETE USING (company_id = auth.get_company_id());

-- Timesheets table policies
CREATE POLICY "Users can view timesheets from their company" ON timesheets
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert timesheets into their company" ON timesheets
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update timesheets from their company" ON timesheets
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete timesheets from their company" ON timesheets
  FOR DELETE USING (company_id = auth.get_company_id());

-- Materials table policies
CREATE POLICY "Users can view materials from their company" ON materials
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert materials into their company" ON materials
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update materials from their company" ON materials
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete materials from their company" ON materials
  FOR DELETE USING (company_id = auth.get_company_id());

-- Suppliers table policies
CREATE POLICY "Users can view suppliers from their company" ON suppliers
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert suppliers into their company" ON suppliers
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update suppliers from their company" ON suppliers
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete suppliers from their company" ON suppliers
  FOR DELETE USING (company_id = auth.get_company_id());

-- Purchase orders table policies
CREATE POLICY "Users can view purchase orders from their company" ON purchase_orders
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert purchase orders into their company" ON purchase_orders
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update purchase orders from their company" ON purchase_orders
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete purchase orders from their company" ON purchase_orders
  FOR DELETE USING (company_id = auth.get_company_id());

-- PO items table policies
CREATE POLICY "Users can view po items from their company" ON po_items
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert po items into their company" ON po_items
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update po items from their company" ON po_items
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete po items from their company" ON po_items
  FOR DELETE USING (company_id = auth.get_company_id());

-- Goods receipts table policies
CREATE POLICY "Users can view goods receipts from their company" ON goods_receipts
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert goods receipts into their company" ON goods_receipts
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update goods receipts from their company" ON goods_receipts
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete goods receipts from their company" ON goods_receipts
  FOR DELETE USING (company_id = auth.get_company_id());

-- Expenses table policies
CREATE POLICY "Users can view expenses from their company" ON expenses
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert expenses into their company" ON expenses
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update expenses from their company" ON expenses
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete expenses from their company" ON expenses
  FOR DELETE USING (company_id = auth.get_company_id());

-- Equipment table policies
CREATE POLICY "Users can view equipment from their company" ON equipment
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert equipment into their company" ON equipment
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update equipment from their company" ON equipment
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete equipment from their company" ON equipment
  FOR DELETE USING (company_id = auth.get_company_id());

-- Snags table policies
CREATE POLICY "Users can view snags from their company" ON snags
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert snags into their company" ON snags
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update snags from their company" ON snags
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete snags from their company" ON snags
  FOR DELETE USING (company_id = auth.get_company_id());

-- Invoices table policies
CREATE POLICY "Users can view invoices from their company" ON invoices
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert invoices into their company" ON invoices
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update invoices from their company" ON invoices
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete invoices from their company" ON invoices
  FOR DELETE USING (company_id = auth.get_company_id());

-- Payments table policies
CREATE POLICY "Users can view payments from their company" ON payments
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert payments into their company" ON payments
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update payments from their company" ON payments
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete payments from their company" ON payments
  FOR DELETE USING (company_id = auth.get_company_id());

-- Credit notes table policies
CREATE POLICY "Users can view credit notes from their company" ON credit_notes
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert credit notes into their company" ON credit_notes
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update credit notes from their company" ON credit_notes
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete credit notes from their company" ON credit_notes
  FOR DELETE USING (company_id = auth.get_company_id());

-- Document templates table policies
CREATE POLICY "Users can view document templates from their company" ON document_templates
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert document templates into their company" ON document_templates
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());

CREATE POLICY "Users can update document templates from their company" ON document_templates
  FOR UPDATE USING (company_id = auth.get_company_id());

CREATE POLICY "Users can delete document templates from their company" ON document_templates
  FOR DELETE USING (company_id = auth.get_company_id());

-- Notifications table policies
CREATE POLICY "Users can view their own notifications" ON notifications
  FOR SELECT USING (user_id = auth.uid()::text::integer);

CREATE POLICY "Users can update their own notifications" ON notifications
  FOR UPDATE USING (user_id = auth.uid()::text::integer);

-- Audit logs table policies
CREATE POLICY "Users can view audit logs from their company" ON audit_logs
  FOR SELECT USING (company_id = auth.get_company_id());

CREATE POLICY "Users can insert audit logs into their company" ON audit_logs
  FOR INSERT WITH CHECK (company_id = auth.get_company_id());