import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/useAuth.js';
import { LoadingState } from '../ui/LoadingState.jsx';
import { AuthServiceError } from './AuthServiceError.jsx';

export function RequireAuth({ children }) {
  const user = useAuth((state) => state.user);
  const isLoading = useAuth((state) => state.isLoading);
  const initializationError = useAuth((state) => state.initializationError);
  const retryInitialization = useAuth((state) => state.retryInitialization);
  const location = useLocation();

  if (isLoading) {
    return <LoadingState label="Checking your session…" fullScreen />;
  }

  if (initializationError) {
    return (
      <AuthServiceError
        message={initializationError}
        onRetry={() => void retryInitialization()}
      />
    );
  }

  if (!user) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  return children;
}
