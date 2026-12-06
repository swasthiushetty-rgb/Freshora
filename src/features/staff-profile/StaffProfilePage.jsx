import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDate } from '../../lib/formatting/formatters';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { Badge, Button, Card, PageHeader, StatusBadge } from '../../components/ui/Primitives';
import { Field, Input } from '../../components/forms/FormFields';

export function StaffProfilePage() {
  const { user, profile, roles, refreshAccess } = useStaffAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!supabase || !user) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim(), phone: phone.trim() || null })
        .eq('id', user.id);
      if (error) throw error;
      toast.success('Personal profile updated.');
      await refreshAccess();
    } catch (err) {
      toast.error(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="My Staff Profile"
        description="Roles, lifecycle state, and permissions are controlled strictly by your Owner / Administrator."
      />

      <Card title="Assignment & Account Status">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-bold uppercase text-muted">Work Email</p>
            <p className="font-semibold text-navy mt-0.5">{profile?.email}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-muted">Account State</p>
            <div className="flex gap-2 mt-1">
              <StatusBadge status={profile?.staff_status || 'active'} />
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-muted">Assigned Role(s)</p>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {roles.map((r) => (
                <Badge key={r} tone="info">
                  {r}
                </Badge>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-muted">Department / Joined</p>
            <p className="text-body mt-0.5">
              {profile?.department || 'General'} • {formatISTDate(profile?.created_at)}
            </p>
          </div>
        </div>
      </Card>

      <Card title="Personal Contact Details">
        <form onSubmit={handleSave} className="space-y-4">
          <Field id="sp-name" label="Display Name" required>
            <Input
              id="sp-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          <Field id="sp-phone" label="Phone">
            <Input id="sp-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Button type="submit" loading={saving}>
            Save Personal Details
          </Button>
        </form>
      </Card>
    </div>
  );
}
