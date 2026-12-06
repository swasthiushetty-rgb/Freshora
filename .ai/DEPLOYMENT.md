# DEPLOYMENT.md

> **Status:** Not deployed. Phase 1 scope explicitly excludes production deployment unless separately authorized. Never store actual secret values in this file.

---

## 1. Environments

| Environment | Purpose | Status |
| --- | --- | --- |
| **Local Development** | Vite dev server (`npm.cmd run dev`) connected to owner's Supabase project via `.env` | Code & build ready (`node_modules` installed) |
| **Supabase Project** | PostgreSQL, Auth, Storage (`database_setup.sql` + additive Phase 2, 3 & 4 SQL scripts run manually by owner in SQL Editor) | Scripts ready; manual SQL run & verification required |
| **Production Hosting** | Out of scope until owner authorization | Excluded |

## 2. Required Environment Variable NAMES (Frontend `.env.example`)

Only public client-safe variables belong in the Vite frontend:
- `VITE_SUPABASE_URL` — Supabase project URL (or `NEXT_PUBLIC_SUPABASE_URL`)
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase public publishable/anon key (or `VITE_SUPABASE_ANON_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)

**Strictly Forbidden in Frontend / `.env` committed to Git:**
- `SUPABASE_SERVICE_ROLE_KEY`
- Database connection strings / passwords
- Any future payment or messaging API secrets

## 3. Manual Database Setup & Migration Notes

- Phase 1 delivers **one** consolidated script at repository root: `database_setup.sql` and step-by-step instructions in `docs/SUPABASE_MANUAL_SETUP.md`.
- **Execution rule:** The AI agent never connects to or executes SQL against the owner's Supabase project. The owner executes `database_setup.sql` manually in the Supabase SQL Editor after verifying the target environment.
- **First Admin Bootstrap:** Executed manually after creating the first Auth user in Supabase Dashboard (see `DECISIONS.md` `DEC-003` and `docs/SUPABASE_MANUAL_SETUP.md`).
