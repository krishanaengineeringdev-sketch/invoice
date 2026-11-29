import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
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
  Users,
  Sun,
  Moon,
  Monitor,
  Check,
  HelpCircle,
  ChevronDown
} from 'lucide-react';

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export default function Navbar({ activeTab, customActions }) {
  const navigate = useNavigate();
  const { displayName } = useAuth();
  const { themeChoice, resolvedTheme, setThemeChoice } = useTheme();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const themeMenuRef = useRef(null);
  const userMenuRef = useRef(null);

  useEffect(() => {
    if (!isThemeMenuOpen && !isUserMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) {
        setIsThemeMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setIsThemeMenuOpen(false);
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isThemeMenuOpen, isUserMenuOpen]);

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
    <header className="bg-[var(--navbar-bg)] text-[var(--navbar-text)] shadow-md sticky top-0 z-40 w-full overflow-x-clip border-b border-[var(--border)]/20 print:hidden">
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
              <h1 className="text-[18px] font-bold tracking-tight text-[var(--navbar-text)] font-heading leading-tight whitespace-nowrap">
                Krishna Engineering
              </h1>
              <span className="text-[11px] text-gray-300 font-medium tracking-wide block leading-tight whitespace-nowrap">
                GST Invoice Portal
              </span>
            </div>
          </Link>

          {/* Thin Divider after Brand Block (Desktop >=1100px) */}
          <div
            className="hidden min-[1100px]:block h-8 w-px bg-white/15 shrink-0 mx-0.5"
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
                      ? 'bg-[var(--primary)] text-[#111827] shadow-xs'
                      : 'text-gray-200 hover:text-white hover:bg-white/10'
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

            {/* Theme Toggle Dropdown (>=900px, right zone before email pill) */}
            <div ref={themeMenuRef} className="relative hidden min-[900px]:block shrink-0">
              <button
                type="button"
                onClick={() => setIsThemeMenuOpen((prev) => !prev)}
                title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                aria-haspopup="menu"
                aria-expanded={isThemeMenuOpen}
                className="inline-flex items-center justify-center gap-1.5 h-[40px] min-w-[40px] px-2.5 rounded-[10px] bg-white/10 hover:bg-white/20 text-[var(--navbar-text)] text-xs font-bold transition-colors cursor-pointer border border-white/15 shrink-0"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-[18px] h-[18px] text-[var(--primary)] shrink-0" strokeWidth={2} />
                ) : (
                  <Moon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                )}
              </button>

              {isThemeMenuOpen && (
                <div
                  role="menu"
                  aria-label="Theme preference"
                  className="absolute right-0 mt-2 w-40 rounded-xl bg-[var(--card-bg)] text-[var(--text)] border border-[var(--border)] shadow-xl p-1.5 z-50"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const OptionIcon = opt.icon;
                    const active = themeChoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setThemeChoice(opt.id);
                          setIsThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--primary)]/15 text-[var(--text)] font-bold'
                            : 'text-[var(--text)] hover:bg-[var(--hover)] font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <OptionIcon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'
                            }`}
                            strokeWidth={2}
                          />
                          <span>{opt.label}</span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* User Menu Dropdown (40px tall; icon-only <1280px with tooltip, full email >=1280px) */}
            <div ref={userMenuRef} className="relative hidden sm:block shrink-0">
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                title={`${displayName} — Account & Help`}
                aria-label="User menu"
                aria-haspopup="menu"
                aria-expanded={isUserMenuOpen}
                className="flex items-center justify-center gap-2 h-[40px] px-1.5 xl:px-3 rounded-full bg-white/10 hover:bg-white/20 text-[var(--navbar-text)] text-xs font-medium border border-white/15 transition-colors cursor-pointer shrink-0"
              >
                <div className="w-7 h-7 rounded-full bg-[var(--primary)] text-[#111827] flex items-center justify-center font-bold shrink-0">
                  <User className="w-[18px] h-[18px]" strokeWidth={2} />
                </div>
                <span className="hidden xl:inline font-semibold whitespace-nowrap max-w-[170px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-300 shrink-0 hidden sm:inline" strokeWidth={2} />
              </button>

              {isUserMenuOpen && (
                <div
                  role="menu"
                  aria-label="User menu"
                  className="absolute right-0 mt-2 w-56 rounded-xl bg-[var(--card-bg)] text-[var(--text)] border border-[var(--border)] shadow-xl p-1.5 z-50"
                >
                  <div className="px-3 py-2 border-b border-[var(--border)] mb-1">
                    <span className="block text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)]">
                      Signed In As
                    </span>
                    <span className="block text-xs font-bold text-[var(--text)] truncate mt-0.5">
                      {displayName}
                    </span>
                  </div>

                  <Link
                    to="/help"
                    role="menuitem"
                    onClick={() => setIsUserMenuOpen(false)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeTab === 'help'
                        ? 'bg-[var(--primary)]/15 text-[var(--text)] font-bold'
                        : 'text-[var(--text)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    <HelpCircle className="w-4 h-4 text-[var(--primary)] shrink-0" strokeWidth={2} />
                    <span>Help &amp; Guide</span>
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/45 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>

            {/* Logout Button (40px tall; icon + text >=1100px, icon-only <1100px) */}
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="inline-flex items-center justify-center gap-2 h-[40px] min-w-[40px] px-2.5 min-[1100px]:px-3.5 rounded-[10px] bg-white/10 hover:bg-[var(--primary)] text-[var(--navbar-text)] hover:text-[#111827] text-xs font-bold transition-all duration-150 cursor-pointer border border-white/15 hover:border-transparent whitespace-nowrap shrink-0"
            >
              <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              <span className="hidden min-[1100px]:inline">Logout</span>
            </button>

            {/* Hamburger Menu Toggle (<1100px) */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="min-[1100px]:hidden min-h-[44px] min-w-[44px] p-2 rounded-[10px] bg-white/10 text-[var(--navbar-text)] hover:bg-white/20 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              aria-label="Toggle navigation menu"
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="w-6 h-6 text-[var(--primary)]" strokeWidth={2} />
              ) : (
                <Menu className="w-6 h-6" strokeWidth={2} />
              )}
            </button>

          </div>

        </div>
      </div>

      {/* Tablet & Mobile Collapsible Navigation Drawer (<1100px) */}
      {isMobileMenuOpen && (
        <div className="min-[1100px]:hidden border-t border-white/15 bg-[var(--navbar-bg)] px-4 pt-3 pb-4 space-y-3">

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
                      ? 'bg-[var(--primary)] text-[#111827]'
                      : 'text-gray-200 hover:text-white hover:bg-white/10'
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
            <div className="pt-2 border-t border-white/15 flex flex-col gap-2 sm:hidden">
              {customActions}
            </div>
          )}

          {/* Mobile Theme Toggle (<900px inside hamburger menu, 44px tap target) */}
          <div className="min-[900px]:hidden pt-2 border-t border-white/15 space-y-2">
            <span className="block text-[10px] text-gray-300 font-bold uppercase tracking-wider px-1">
              Appearance
            </span>
            <div
              role="group"
              aria-label="Theme preference"
              className="grid grid-cols-3 gap-1.5 p-1 rounded-[12px] bg-white/10 border border-white/10"
            >
              {THEME_OPTIONS.map((opt) => {
                const OptionIcon = opt.icon;
                const active = themeChoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setThemeChoice(opt.id)}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[10px] text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--primary)] text-[#111827] shadow-xs'
                        : 'text-gray-200 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <OptionIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* User Info & Logout Button */}
          <div className="pt-3 border-t border-white/15 flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-[10px] bg-white/10 text-gray-200 text-xs">
              <div className="w-7 h-7 rounded-full bg-[var(--primary)] text-[#111827] flex items-center justify-center font-bold shrink-0">
                <User className="w-[18px] h-[18px]" strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] text-gray-300 font-bold uppercase tracking-wider">Logged In As</span>
                <span className="font-bold text-white truncate block">{displayName}</span>
              </div>
            </div>

            <Link
              to="/help"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-[10px] text-xs font-bold transition-colors min-h-[44px] border ${
                activeTab === 'help'
                  ? 'bg-[var(--primary)] text-[#111827] border-transparent'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              }`}
            >
              <HelpCircle className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              <span>Help &amp; Guide</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                handleLogout();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors min-h-[44px] cursor-pointer"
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
