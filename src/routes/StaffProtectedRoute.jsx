import { Navigate } from 'react-router-dom';
import { useStaffAuth } from '../features/staff-auth/StaffAuthContext';
import { EmptyState, LoadingState } from '../components/ui/Primitives';

export function StaffProtectedRoute({ children, requiredAnyPermissions }) {
  const { loading, session, isStaffAuthorized, canAny } = useStaffAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingState message="Verifying staff session and permissions..." />
      </div>
    );
  }

  if (!session || !isStaffAuthorized) {
    return <Navigate to="/staff/login" replace />;
  }

  if (requiredAnyPermissions && !canAny(requiredAnyPermissions)) {
    return (
      <EmptyState
        title="Permission Restricted"
        description="Your current staff role or permission overrides do not include access to this operation."
      />
    );
  }

  return children;
}
