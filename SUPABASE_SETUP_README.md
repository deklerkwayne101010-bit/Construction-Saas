# Supabase Setup Instructions for Construction SaaS

This guide provides step-by-step instructions to set up your Supabase project for the Construction SaaS application.

## Prerequisites

- A Supabase account (sign up at https://supabase.com)
- Node.js and npm installed
- Prisma CLI installed (`npm install -g prisma`)

## Step 1: Create Supabase Project

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Click "New Project"
3. Fill in project details:
   - **Name**: `construction-saas` (or your preferred name)
   - **Database Password**: Choose a strong password (save this!)
   - **Region**: Select the closest region to your users
4. Click "Create new project"
5. Wait for the project to be fully provisioned (this may take a few minutes)

## Step 2: Get Project Credentials

After your project is created:

1. Go to **Settings** → **API** in your Supabase dashboard
2. Copy the following values:
   - **Project URL**
   - **anon/public key**
   - **service_role key** (keep this secret!)

3. Go to **Settings** → **Database** and copy:
   - **Connection string** (with password)

## Step 3: Configure Environment Variables

1. Open `construction-saas/.env.local`
2. Replace the placeholder values with your actual Supabase credentials:

```env
# Replace with your actual Supabase project URL
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co

# Replace with your actual anon key
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here

# Replace with your actual service role key (keep secret!)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Replace with your actual database connection string
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.your-project-id.supabase.co:5432/postgres

# Optional: Add your OpenAI API key for AI features
OPENAI_API_KEY=your-openai-api-key-here
```

## Step 4: Set Up Database Schema

1. Navigate to your project directory:
   ```bash
   cd construction-saas
   ```

2. Generate and push your Prisma schema to Supabase:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

## Step 5: Configure Storage Buckets

1. In your Supabase dashboard, go to **Storage**
2. Run the storage setup script:
   - Go to **SQL Editor**
   - Copy and paste the contents of `supabase/storage-setup.sql`
   - Click "Run" to execute the script

This will create the following buckets with proper configurations:
- `inspections` - For inspection photos and documents
- `progress-photos` - For construction progress photos
- `receipts` - For expense receipts
- `documents` - For project documents
- `avatars` - For user profile pictures

## Step 6: Enable Row Level Security (RLS)

1. In **SQL Editor**, run the RLS policies script:
   - Copy and paste the contents of `supabase/rls-policies.sql`
   - Click "Run" to execute the script

This enables multi-tenant data isolation, ensuring users can only access data from their own company.

## Step 7: Configure Authentication

1. In your Supabase dashboard, go to **Authentication** → **Settings**
2. Configure the following:
   - **Site URL**: `http://localhost:3000` (for development)
   - **Redirect URLs**: Add `http://localhost:3000/auth/callback`
   - **JWT Expiry**: 3600 seconds (1 hour)
   - Enable email confirmations if desired

## Step 8: Test the Setup

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Verify the connection by checking:
   - Database connection in your application
   - File uploads to storage buckets
   - Authentication flows

## Step 9: Production Deployment

When deploying to production:

1. Update environment variables in your hosting platform
2. Change the **Site URL** in Supabase Auth settings to your production domain
3. Add your production domain to **Redirect URLs**
4. Consider enabling additional security features like MFA

## File Structure Created

```
construction-saas/
├── supabase/
│   ├── config.toml          # Supabase CLI configuration
│   ├── storage-setup.sql    # Storage buckets and policies
│   └── rls-policies.sql     # Row Level Security policies
├── .env.local               # Environment variables (configure with your keys)
├── prisma/
│   └── schema.prisma        # Updated with Supabase extensions
└── SUPABASE_SETUP_README.md # This setup guide
```

## Troubleshooting

### Database Connection Issues
- Verify your `DATABASE_URL` is correct
- Ensure your database password doesn't contain special characters that need URL encoding
- Check that your IP is allowed in Supabase network restrictions

### Authentication Issues
- Confirm `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set correctly
- Ensure redirect URLs are configured in Supabase Auth settings

### Storage Issues
- Verify storage buckets were created successfully
- Check that RLS policies are applied correctly
- Ensure proper file permissions for uploads

### Prisma Issues
- Run `npx prisma generate` after any schema changes
- Use `npx prisma db push` to sync schema changes to Supabase

## Security Notes

- Never commit `.env.local` to version control
- Keep your `SUPABASE_SERVICE_ROLE_KEY` secure and never expose it in client-side code
- Regularly rotate your database password and API keys
- Enable RLS on all tables to maintain data isolation between tenants

## Next Steps

After completing this setup:
1. Implement authentication in your application
2. Create user registration and company setup flows
3. Add file upload functionality for the storage buckets
4. Implement the multi-tenant data access patterns

For additional help, refer to the [Supabase Documentation](https://supabase.com/docs) or check the [Prisma Documentation](https://www.prisma.io/docs).