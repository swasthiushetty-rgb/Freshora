import { Navigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { EmptyState, LoadingState } from '../components/ui/Primitives';

export function ProtectedRoute({ children, requiredAnyPermissions }) {
  const { loading, session, isStaff, canAny } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <LoadingState message="Verifying administrator session and permissions..." />
      </div>
    );
  }

  if (!session || !isStaff) {
    return <Navigate to="/admin/login" replace />;
  }

  if (requiredAnyPermissions && !canAny(requiredAnyPermissions)) {
    return (
      <EmptyState
        title="Permission Restricted"
        description="Your current role does not include permission to access this module. Contact the Owner if you need access."
      />
    );
  }

  return children;
}
