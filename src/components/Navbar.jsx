import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import {
  Menu,
  X,
  User,
  LogOut,
  LayoutDashboard,
  FileText,
  Boxes,
  ClipboardList,
  Truck,
  Users
} from 'lucide-react';

export default function Navbar({ activeTab, customActions }) {
  const navigate = useNavigate();
  const { displayName } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error('Error signing out:', err);
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const navLinks = [
    { id: 'dashboard', label: 'Dashboard', title: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { id: 'quotations', label: 'Quotations', title: 'Quotations', to: '/quotations', icon: ClipboardList },
    { id: 'challans', label: 'Challans', title: 'Delivery Challans', to: '/challans', icon: Truck },
    { id: 'invoices', label: 'Invoices', title: 'Invoice History', to: '/invoices', icon: FileText },
    { id: 'buyers', label: 'Buyers', title: 'Buyers', to: '/buyers', icon: Users },
    { id: 'materials', label: 'Materials', title: 'Materials', to: '/materials', icon: Boxes },
  ];

  return (
    <header className="bg-[#36454F] dark:bg-slate-900 text-white shadow-md sticky top-0 z-40 w-full overflow-x-clip border-b border-transparent dark:border-slate-800 print:hidden">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-4 xl:px-6">
        <div className="h-16 flex items-center gap-3 min-w-0">

          {/* Brand Block (Left) */}
          <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src="/logo.png"
              alt="Krishna Engineering"
              className="h-[40px] w-[40px] object-contain rounded-lg shadow-xs group-hover:scale-105 transition-transform shrink-0 bg-white p-0.5"
            />
            <div className="shrink-0">
              <h1 className="text-[18px] font-bold tracking-tight text-white font-heading leading-tight whitespace-nowrap">
                Krishna Engineering
              </h1>
              <span className="text-[11px] text-slate-300 dark:text-slate-400 font-medium tracking-wide block leading-tight whitespace-nowrap">
                GST Invoice Portal
              </span>
            </div>
          </Link>

          {/* Thin Divider after Brand Block (Desktop >=1100px) */}
          <div
            className="hidden min-[1100px]:block h-8 w-px bg-white/15 dark:bg-slate-700 shrink-0 mx-0.5"
            aria-hidden="true"
          />

          {/* Desktop Navigation Links (>=1100px) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden min-[1100px]:flex items-center gap-[6px] shrink-0"
          >
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <Link
                  key={link.id}
                  to={link.to}
                  title={link.title}
                  className={`inline-flex items-center gap-[8px] h-[40px] px-[14px] rounded-[10px] text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                    isActive
                      ? 'bg-[#F2A104] text-[#36454F] shadow-xs'
                      : 'text-slate-200 hover:text-white hover:bg-white/10 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Side Group (User + Logout + Mobile Hamburger) */}
          <div className="ml-auto flex items-center gap-2 shrink-0">

            {/* Optional Custom Action Buttons */}
            {customActions && (
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                {customActions}
              </div>
            )}

            {/* User Email Pill (40px tall; icon-only <1280px with tooltip, full email >=1280px) */}
            <div
              title={displayName}
              className="hidden sm:flex items-center justify-center gap-2 h-[40px] px-1.5 xl:px-3 rounded-full bg-white/10 dark:bg-slate-800 text-white text-xs font-medium border border-white/15 dark:border-slate-700 shrink-0"
            >
              <div className="w-7 h-7 rounded-full bg-[#F2A104] text-[#36454F] flex items-center justify-center font-bold shrink-0">
                <User className="w-[18px] h-[18px]" strokeWidth={2} />
              </div>
              <span className="hidden xl:inline font-semibold whitespace-nowrap max-w-[180px] truncate">
                {displayName}
              </span>
            </div>

            {/* Logout Button (40px tall; icon + text >=1100px, icon-only <1100px) */}
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="inline-flex items-center justify-center gap-2 h-[40px] min-w-[40px] px-2.5 min-[1100px]:px-3.5 rounded-[10px] bg-white/10 dark:bg-slate-800 hover:bg-[#F2A104] text-white hover:text-[#36454F] text-xs font-bold transition-all duration-150 cursor-pointer border border-white/15 dark:border-slate-700 hover:border-transparent whitespace-nowrap shrink-0"
            >
              <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              <span className="hidden min-[1100px]:inline">Logout</span>
            </button>

            {/* Hamburger Menu Toggle (<1100px) */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="min-[1100px]:hidden min-h-[44px] min-w-[44px] p-2 rounded-[10px] bg-white/10 dark:bg-slate-800 text-white hover:bg-white/20 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6 text-[#F2A104]" strokeWidth={2} />
              ) : (
                <Menu className="w-6 h-6" strokeWidth={2} />
              )}
            </button>

          </div>

        </div>
      </div>

      {/* Tablet & Mobile Collapsible Navigation Drawer (<1100px) */}
      {isMobileMenuOpen && (
        <div className="min-[1100px]:hidden border-t border-white/10 dark:border-slate-800 bg-[#36454F] dark:bg-slate-900 px-4 pt-3 pb-4 space-y-3">

          {/* Links List (44px+ tap target) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <Link
                  key={link.id}
                  to={link.to}
                  title={link.title}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-bold whitespace-nowrap transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-[#F2A104] text-[#36454F]'
                      : 'text-slate-200 hover:text-white hover:bg-white/10 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Mobile Custom Actions (if passed) */}
          {customActions && (
            <div className="pt-2 border-t border-white/10 dark:border-slate-800 flex flex-col gap-2 sm:hidden">
              {customActions}
            </div>
          )}

          {/* User Info & Logout Button */}
          <div className="pt-3 border-t border-white/10 dark:border-slate-800 flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] bg-white/5 dark:bg-slate-800/70 text-slate-200 text-xs">
              <div className="w-7 h-7 rounded-full bg-[#F2A104] text-[#36454F] flex items-center justify-center font-bold shrink-0">
                <User className="w-[18px] h-[18px]" strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] text-slate-400 font-bold uppercase tracking-wider">Logged In As</span>
                <span className="font-bold text-white truncate block">{displayName}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                handleLogout();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-[10px] bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold transition-colors min-h-[44px] cursor-pointer"
            >
              <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              <span>Logout</span>
            </button>
          </div>

        </div>
      )}
    </header>
  );
}
