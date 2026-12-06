import { useCallback, useEffect, useState } from 'react';
import { Headphones, MessageSquarePlus, Plus } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { formatISTDateTime } from '../../lib/formatting/formatters';
import { PERMISSIONS } from '../../lib/permissions/permissions';
import { useStaffAuth } from '../staff-auth/StaffAuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { DataTable } from '../../components/tables/DataTable';
import {
  Badge,
  Button,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { Field, Input, Select, Textarea } from '../../components/forms/FormFields';

const TICKET_STATUSES = ['open', 'in_progress', 'waiting', 'resolved'];

const TICKET_STATUS_TONES = {
  open: 'warning',
  in_progress: 'info',
  waiting: 'neutral',
  resolved: 'success',
};

export function StaffSupportPage() {
  const { can } = useStaffAuth();
  const toast = useToast();

  const [tickets, setTickets] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [nextStatus, setNextStatus] = useState('open');
  const [newNote, setNewNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    customer_name: '',
    customer_contact_masked: '',
    subject: '',
    assigned_to: '',
  });

  const canAssign = can(PERMISSIONS.ORDERS_ASSIGN);
  const canUpdateStatus = can(PERMISSIONS.SUPPORT_UPDATE_STATUS);
  const canAddNote = can(PERMISSIONS.SUPPORT_ADD_NOTE);

  const loadTickets = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('support_tickets')
        .select(
          'id, ticket_number, order_id, customer_name, customer_contact_masked, subject, status, assigned_to, created_at, updated_at'
        )
        .order('updated_at', { ascending: false })
        .limit(100);
      if (err) throw err;
      setTickets(data || []);

      if (canAssign) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .eq('is_active', true);
        setStaffList(profs || []);
      }
    } catch (err) {
      setError(err.message || 'Unable to load support tickets.');
    } finally {
      setLoading(false);
    }
  }, [canAssign]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openTicketModal = async (ticket) => {
    setSelectedTicket(ticket);
    setNextStatus(ticket.status);
    setNewNote('');
    setNotes([]);
    setNotesLoading(true);
    try {
      const { data, error: err } = await supabase
        .from('support_ticket_notes')
        .select('id, author_id, note, is_internal, created_at')
        .eq('ticket_id', ticket.id)
        .order('created_at', { ascending: true });
      if (err) throw err;
      setNotes(data || []);
    } catch (err) {
      toast.error(err.message || 'Could not load ticket notes.');
    } finally {
      setNotesLoading(false);
    }
  };

  const handleUpdateTicket = async (e) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setSaving(true);
    try {
      const { error: err } = await supabase.rpc('staff_update_support_ticket', {
        p_ticket_id: selectedTicket.id,
        p_status: canUpdateStatus ? nextStatus : null,
        p_note: canAddNote ? newNote.trim() : '',
      });
      if (err) throw err;
      toast.success('Support ticket updated.');
      setSelectedTicket(null);
      await loadTickets();
    } catch (err) {
      toast.error(err.message || 'Ticket update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!createForm.subject.trim()) return;
    setSaving(true);
    try {
      const ticketNumber = `SUP-${Date.now().toString().slice(-6)}`;
      const { error: err } = await supabase.from('support_tickets').insert({
        ticket_number: ticketNumber,
        customer_name: createForm.customer_name.trim(),
        customer_contact_masked: createForm.customer_contact_masked.trim(),
        subject: createForm.subject.trim(),
        assigned_to: createForm.assigned_to || null,
        status: 'open',
      });
      if (err) throw err;
      toast.success(`Support ticket ${ticketNumber} created.`);
      setCreateOpen(false);
      setCreateForm({
        customer_name: '',
        customer_contact_masked: '',
        subject: '',
        assigned_to: '',
      });
      await loadTickets();
    } catch (err) {
      toast.error(err.message || 'Failed to create support ticket.');
    } finally {
      setSaving(false);
    }
  };

  const filtered =
    statusFilter === 'all' ? tickets : tickets.filter((t) => t.status === statusFilter);

  return (
    <div>
      <PageHeader
        title="Support Queue"
        description="Assigned customer issue tickets with masked contact details and internal resolution notes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter ticket status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </Select>
            {canAssign && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" /> New Ticket
              </Button>
            )}
          </div>
        }
      />

      {!loading && !error && filtered.length === 0 ? (
        <EmptyState
          title="No assigned support tickets"
          description="Customer support issues assigned to you will appear here."
        />
      ) : (
        <DataTable
          loading={loading}
          error={error}
          onRetry={loadTickets}
          rows={filtered}
          columns={[
            {
              key: 'ticket_number',
              label: 'Ticket',
              render: (row) => (
                <div>
                  <p className="font-bold text-navy">{row.ticket_number}</p>
                  <p className="text-xs text-muted">{formatISTDateTime(row.updated_at)}</p>
                </div>
              ),
            },
            {
              key: 'subject',
              label: 'Issue',
              render: (row) => (
                <div>
                  <p className="font-semibold text-navy">{row.subject}</p>
                  <p className="text-xs text-muted">
                    {row.customer_name || 'Guest'}{' '}
                    {row.customer_contact_masked ? `(${row.customer_contact_masked})` : ''}
                  </p>
                </div>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              render: (row) => (
                <Badge tone={TICKET_STATUS_TONES[row.status] || 'neutral'}>
                  {row.status.replace('_', ' ')}
                </Badge>
              ),
            },
            {
              key: 'actions',
              label: 'Action',
              render: (row) => (
                <Button size="sm" variant="secondary" onClick={() => openTicketModal(row)}>
                  <MessageSquarePlus className="w-4 h-4" /> Open
                </Button>
              ),
            },
          ]}
        />
      )}

      <Modal
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={
          selectedTicket
            ? `${selectedTicket.ticket_number} — ${selectedTicket.subject}`
            : 'Support Ticket'
        }
      >
        {selectedTicket && (
          <form onSubmit={handleUpdateTicket} className="space-y-4">
            <div className="rounded-xl bg-cream border border-beige p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-navy">
                  {selectedTicket.customer_name || 'Customer'}
                </p>
                <p className="text-muted">
                  Masked Contact: {selectedTicket.customer_contact_masked || 'Not provided'}
                </p>
              </div>
              <StatusBadge status={selectedTicket.status} />
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted mb-2 flex items-center gap-1.5">
                <Headphones className="w-3.5 h-3.5" /> Internal Notes History
              </h3>
              {notesLoading ? (
                <p className="text-xs text-muted">Loading notes...</p>
              ) : notes.length === 0 ? (
                <p className="text-xs text-muted italic">No internal notes recorded yet.</p>
              ) : (
                <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {notes.map((n) => (
                    <li key={n.id} className="rounded-xl border border-beige bg-cream/60 p-3 text-xs">
                      <p className="text-body">{n.note}</p>
                      <p className="text-muted mt-1">{formatISTDateTime(n.created_at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {canUpdateStatus && (
              <Field label="Ticket Status">
                <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace('_', ' ')}
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            {canAddNote && (
              <Field label="Add Internal Resolution Note">
                <Textarea
                  rows={3}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Record customer follow-up summary or resolution steps..."
                />
              </Field>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setSelectedTicket(null)}>
                Close
              </Button>
              {(canUpdateStatus || canAddNote) && (
                <Button type="submit" loading={saving}>
                  Save Update
                </Button>
              )}
            </div>
          </form>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket">
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <Field label="Subject" required>
            <Input
              required
              value={createForm.subject}
              onChange={(e) => setCreateForm((f) => ({ ...f, subject: e.target.value }))}
              placeholder="e.g., Missing dressing packet on order"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Customer First Name / Alias">
              <Input
                value={createForm.customer_name}
                onChange={(e) => setCreateForm((f) => ({ ...f, customer_name: e.target.value }))}
                placeholder="e.g., Asha"
              />
            </Field>
            <Field label="Masked Contact">
              <Input
                value={createForm.customer_contact_masked}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, customer_contact_masked: e.target.value }))
                }
                placeholder="e.g., ******4321"
              />
            </Field>
          </div>
          <Field label="Assign To Staff">
            <Select
              value={createForm.assigned_to}
              onChange={(e) => setCreateForm((f) => ({ ...f, assigned_to: e.target.value }))}
            >
              <option value="">Unassigned</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name || s.email}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Ticket
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
