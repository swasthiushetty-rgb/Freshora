import { supabase } from './supabase/client';

export async function recordActivityLog({ actorId, actorEmail, action, entityType, entityId, metadata = {} }) {
  if (!supabase || !actorId) return;
  try {
    await supabase.from('activity_logs').insert({
      actor_id: actorId,
      actor_email_snapshot: actorEmail || null,
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      metadata,
    });
  } catch {
    // Non-blocking audit supplement; primary mutation errors are surfaced separately
  }
}
