import React, { useState, useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';
import ImportantNoticeModal from './ImportantNoticeModal';
import { IMPORTANT_NOTICE_STORAGE_KEY } from '../data/helpGuideData';

export default function ProtectedRoute() {
  const { session, isAuthLoading } = useAuth();
  const [showFirstLoginNotice, setShowFirstLoginNotice] = useState(false);

  useEffect(() => {
    if (!session) return;
    try {
      const dismissed = window.localStorage.getItem(IMPORTANT_NOTICE_STORAGE_KEY);
      if (dismissed !== 'true') {
        setShowFirstLoginNotice(true);
      }
    } catch {
      setShowFirstLoginNotice(true);
    }
  }, [session]);

  const handleDismissNotice = () => {
    try {
      window.localStorage.setItem(IMPORTANT_NOTICE_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setShowFirstLoginNotice(false);
  };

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

  return (
    <>
      <Outlet />
      <ImportantNoticeModal
        isOpen={showFirstLoginNotice}
        onDismiss={handleDismissNotice}
        showHelpLink={true}
      />
    </>
  );
}
