import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, HeartPulse } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { getDashboardPathForRole, type UserRole } from '../lib/api.ts';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-300">
        <HeartPulse className="h-8 w-8 text-red-400 animate-pulse" />
        <p className="text-sm font-medium text-cyan-200">Verifying secure session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <section className="py-16 px-4 neo-grid-bg min-h-[65vh]">
        <div className="max-w-lg mx-auto neo-glass-strong rounded-2xl border border-red-400/35 p-8 text-center space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-red-500/20 border border-red-400/35 text-red-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Access Restricted (403)</h1>
          <p className="text-sm text-slate-300">
            You are signed in as <strong className="text-cyan-300">{user.role}</strong>, which does
            not have permission to view this workspace.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to={getDashboardPathForRole(user.role)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-500 neo-glow-red transition-colors"
            >
              Go to My Dashboard
            </Link>
            <Link
              to="/"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400/50"
            >
              Home
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
