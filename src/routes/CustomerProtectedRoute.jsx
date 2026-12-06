import { Navigate, useLocation } from 'react-router-dom';
import { useCustomerAuth } from '../features/customer-auth/CustomerAuthContext';
import { LoadingState } from '../components/ui/Primitives';

export function CustomerProtectedRoute({ children }) {
  const { loading, isAuthenticated } = useCustomerAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingState message="Checking your account session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}
