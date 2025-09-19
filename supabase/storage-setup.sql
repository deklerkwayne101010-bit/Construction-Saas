-- Storage Buckets Setup for Construction SaaS
-- Run this script in Supabase SQL Editor after creating your project

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('inspections', 'inspections', false, 52428800, ARRAY['image/png', 'image/jpeg', 'image/gif', 'application/pdf']),
  ('progress-photos', 'progress-photos', false, 52428800, ARRAY['image/png', 'image/jpeg', 'image/gif']),
  ('receipts', 'receipts', false, 10485760, ARRAY['image/png', 'image/jpeg', 'application/pdf']),
  ('documents', 'documents', false, 26214400, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']),
  ('avatars', 'avatars', true, 5242880, ARRAY['image/png', 'image/jpeg', 'image/gif'])
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for multi-tenant access
-- These policies ensure users can only access files from their own company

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

-- Inspections bucket policies
CREATE POLICY "Users can view inspection files from their company" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'inspections'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can upload inspection files to their company" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'inspections'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can update inspection files from their company" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'inspections'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can delete inspection files from their company" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'inspections'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

-- Progress photos bucket policies
CREATE POLICY "Users can view progress photos from their company" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can upload progress photos to their company" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can update progress photos from their company" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can delete progress photos from their company" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

-- Receipts bucket policies
CREATE POLICY "Users can view receipts from their company" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can upload receipts to their company" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can update receipts from their company" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can delete receipts from their company" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'receipts'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

-- Documents bucket policies
CREATE POLICY "Users can view documents from their company" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can upload documents to their company" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can update documents from their company" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can delete documents from their company" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

-- Avatars bucket policies (public bucket)
CREATE POLICY "Anyone can view avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload their own avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can update their own avatar" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );

CREATE POLICY "Users can delete their own avatar" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.get_company_id()::text
  );