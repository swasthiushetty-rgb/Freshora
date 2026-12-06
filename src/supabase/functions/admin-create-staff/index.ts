import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader) return json({ error: 'Not signed in.' }, 401);

  const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const admin = createClient(url, serviceKey);

  const { data: userData, error: userErr } = await caller.auth.getUser();
  if (userErr || !userData?.user) return json({ error: 'Invalid session.' }, 401);

  const { data: allowed, error: permErr } = await caller.rpc('has_permission', {
    p_permission_code: 'roles.manage',
  });
  if (permErr || allowed !== true) {
    return json({ error: 'Permission denied: roles.manage required.' }, 403);
  }

  let body: Record<string, string>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const fullName = String(body.full_name ?? '').trim();
  const roleCode = String(body.role_code ?? '').trim();
  const department = String(body.department ?? '').trim();

  if (!email || !fullName || !roleCode) {
    return json({ error: 'Name, email and role are required.' }, 400);
  }
  if (password.length < 8) {
    return json({ error: 'Password must be at least 8 characters.' }, 400);
  }
  if (roleCode === 'owner') {
    return json({ error: 'Owner role cannot be assigned here.' }, 403);
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (createErr || !created?.user) {
    return json({ error: createErr?.message ?? 'Could not create user.' }, 400);
  }
  const newId = created.user.id;

  try {
    const { error: profErr } = await admin.from('profiles').upsert({
      id: newId,
      email,
      full_name: fullName,
      is_active: true,
      staff_status: 'active',
      department: department || null,
    });
    if (profErr) throw profErr;

    const { error: roleErr } = await caller.rpc('assign_user_role', {
      p_target_user_id: newId,
      p_role_code: roleCode,
      p_is_active: true,
    });
    if (roleErr) throw roleErr;
  } catch (e) {
    await admin.auth.admin.deleteUser(newId);
    return json({ error: (e as Error).message ?? 'Provisioning failed.' }, 400);
  }

  return json({ ok: true, user_id: newId, email });
});