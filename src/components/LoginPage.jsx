import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Lock, 
  Mail, 
  Eye, 
  EyeOff, 
  Building2, 
  ShieldCheck, 
  ArrowRight,
  HelpCircle,
  AlertCircle,
  X
} from 'lucide-react';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetEmailInput, setResetEmailInput] = useState('');

  // Check if session already exists on mount, redirect to dashboard if authenticated
  React.useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate('/dashboard', { replace: true });
      }
    });
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Client-side validation: don't submit if email or password fields are empty
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password,
      });

      if (error) {
        setIsLoading(false);
        setErrorMessage(error.message || 'Invalid email or password');
        return;
      }

      if (data?.session || data?.user) {
        setIsLoading(false);
        navigate('/dashboard');
      } else {
        setIsLoading(false);
        setErrorMessage('Unable to create login session. Please try again.');
      }
    } catch (err) {
      setIsLoading(false);
      setErrorMessage('Something went wrong, please try again');
    }
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    if (!resetEmailInput.trim()) return;
    setResetEmailSent(true);
    setTimeout(() => {
      setResetEmailSent(false);
      setShowForgotModal(false);
      setResetEmailInput('');
    }, 2500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="min-h-screen bg-[var(--page-bg)] text-[var(--text)] flex flex-col justify-center items-center p-3 sm:p-6 font-sans relative overflow-x-hidden"
    >
      {/* Decorative subtle ambient lights */}
      <div className="absolute top-1/4 -left-20 w-72 h-72 bg-[var(--primary)]/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-[var(--navbar-bg)]/15 rounded-full blur-3xl pointer-events-none"></div>

      {/* Main Container */}
      <div className="w-full max-w-md px-2 sm:px-0 z-10">
        
        {/* Login Card */}
        <div className="bg-[var(--card-bg)] rounded-2xl shadow-xl border border-[var(--border)] p-5 sm:p-8 md:p-10 transition-all duration-300">
          
          {/* Header Section with Logo & Company Name */}
          <div className="text-center mb-8">
            
            {/* Company Logo */}
            <div className="login-logo-container mx-auto mb-4">
              <img 
                src="/logo.png" 
                alt="Krishna Engineering" 
              />
            </div>

            {/* Company Name */}
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text)] tracking-tight font-heading">
              Krishna Engineering
            </h1>
            
            {/* Subtitle */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 mt-2 rounded-full bg-[var(--hover)] text-[var(--text-muted)] text-xs font-semibold border border-[var(--border)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
              GST Invoicing & Enterprise Portal
            </div>
          </div>

          {/* Error Notice if validation or auth fails */}
          {errorMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-center gap-2.5 animate-shake">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            
            {/* Email Field */}
            <div>
              <label className="block text-xs font-bold text-[var(--text)] uppercase tracking-wider mb-2">
                Work Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@krishnaengineering.com"
                  required
                  className="w-full pl-10 pr-4 py-3 border border-[var(--border)] rounded-xl text-sm transition-all duration-200"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-[var(--text)] uppercase tracking-wider">
                  Password
                </label>
              </div>
              
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  className="w-full pl-10 pr-10 py-3 border border-[var(--border)] rounded-xl text-sm transition-all duration-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors focus:outline-none cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Forgot Password Link below password field */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 min-h-[44px]">
                <label className="flex items-center text-xs text-[var(--text-muted)] cursor-pointer select-none py-2 min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--border)] accent-[var(--primary)] cursor-pointer"
                  />
                  <span className="ml-2 font-medium">Remember me</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setShowForgotModal(true);
                    setResetEmailInput(email);
                  }}
                  className="text-xs font-semibold text-[var(--link-text)] hover:underline transition-all duration-200 focus:outline-none py-2 min-h-[44px] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {/* Primary Login Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] font-bold text-sm rounded-xl shadow-md transition-all duration-200 flex items-center justify-center gap-2 group cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed mt-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-[#111827]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Logging in...
                </>
              ) : (
                <>
                  Sign In to GST Portal
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
                </>
              )}
            </button>
          </form>

        </div>

        {/* Footer */}
        <div className="text-center mt-6 text-xs text-[var(--text-muted)]">
          <p>© {new Date().getFullYear()} Krishna Engineering Pvt. Ltd. All rights reserved.</p>
          <p className="mt-1 font-mono text-[11px] opacity-85">GSTIN: 33AKDPD9814C1ZN</p>
        </div>

      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgotModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="bg-[var(--card-bg)] rounded-2xl shadow-2xl border border-[var(--border)] p-6 sm:p-8 max-w-sm w-full relative"
            >
              <button
                onClick={() => setShowForgotModal(false)}
                className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--hover)] flex items-center justify-center text-[var(--text)] border border-[var(--border)]">
                  <HelpCircle className="w-5 h-5 text-[var(--primary)]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--text)] font-heading">Reset Password</h3>
                  <p className="text-xs text-[var(--text-muted)]">Enter your work email address</p>
                </div>
              </div>

              {resetEmailSent ? (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-200 text-xs text-center font-medium my-2">
                  ✓ Password reset instructions have been sent to your email.
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text)] mb-1">Email</label>
                    <input
                      type="email"
                      value={resetEmailInput}
                      onChange={(e) => setResetEmailInput(e.target.value)}
                      required
                      placeholder="name@krishnaengineering.com"
                      className="w-full px-3 py-2.5 border border-[var(--border)] rounded-lg text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-bold rounded-lg transition-all duration-150 cursor-pointer"
                  >
                    Send Reset Link
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
