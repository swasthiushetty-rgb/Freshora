# FRESHORA — Fresh Food & Healthy Meals E-Commerce Platform

A full-stack React + Vite + Tailwind CSS + Supabase e-commerce web application with a Guest Storefront, Customer Account Portal, Admin Dashboard, Staff Operations Portal, and a centralized Light/Dark theme system.

## Tech Stack
- **Frontend**: React 18, Vite, React Router, Tailwind CSS, Lucide Icons
- **Backend / Database**: Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS), PostgreSQL RPCs
- **Testing & Quality**: Vitest, ESLint

## Local Development (VS Code)

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your Supabase project values:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
   ```
   > Never expose `SUPABASE_SERVICE_ROLE_KEY` or database passwords in frontend `.env` files.

3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173/`.

4. **Run tests & production build**:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Supabase Database Setup
Run the SQL files in your Supabase SQL Editor in order:
1. `database_setup.sql`
2. `phase2_customer_migration.sql`
3. `phase3_staff_migration.sql`
4. `phase4_ecommerce_expansion_migration.sql`
5. `phase5_admin_sample_seed.sql` (optional sample data)
6. `phase6_homepage_content_migration.sql`
7. `phase7_customer_invoices_and_policies_migration.sql`
8. `fix_revalidate_cart_items_rpc.sql` (verifies `revalidate_cart_items` grants and reloads PostgREST schema cache)

In **Supabase Dashboard → Authentication → URL Configuration**, add your Site URL and Redirect URLs:
- `http://localhost:5173/auth/callback`
- `http://localhost:5173/reset-password`
- (plus your production domain equivalents)

## Deployment
- **Vercel**: Includes `vercel.json` for SPA routing. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel Project Environment Variables.
- **Netlify**: Includes `netlify.toml` (`npm run build`, publish `dist`, SPA redirect). Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Netlify Environment Variables.
