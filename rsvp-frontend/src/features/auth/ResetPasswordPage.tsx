import { Navigate } from 'react-router-dom';

/**
 * The reset links were replaced by a 6-digit code. Old emails land on the
 * request screen, where a fresh code can be sent.
 */
export function ResetPasswordPage() {
  return <Navigate to="/forgot-password" replace />;
}
