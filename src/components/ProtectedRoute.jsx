import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';

export default function ProtectedRoute() {
  const { session, isAuthLoading } = useAuth();

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] flex flex-col justify-center items-center p-6 text-[var(--text)]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[var(--navbar-bg)] flex items-center justify-center text-[var(--primary)] font-black text-xl shadow-md">
            KE
          </div>
          <span className="font-bold text-lg text-[var(--text)]">Krishna Engineering</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
          <span>Restoring Authentication Session...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
