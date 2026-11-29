import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, X, HelpCircle, CheckCircle2 } from 'lucide-react';
import { IMPORTANT_RULES } from '../data/helpGuideData';

export default function ImportantNoticeModal({ isOpen, onDismiss, showHelpLink = true }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onDismiss();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="important-notice-title"
    >
      <div className="bg-[var(--card-bg)] text-[var(--text)] border border-[var(--border)] rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[var(--navbar-bg)] text-[var(--navbar-text)] px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--primary)] text-[#111827] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h2 id="important-notice-title" className="text-base font-bold font-heading leading-tight">
                Important – Please Read
              </h2>
              <p className="text-xs text-gray-300 mt-0.5">
                முக்கியமான விதிமுறைகள் — பயன்படுத்துவதற்கு முன் படிக்கவும்
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close important notice"
            className="min-h-[44px] min-w-[44px] p-2 rounded-xl hover:bg-white/15 text-gray-200 hover:text-white transition-colors flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs font-medium leading-relaxed">
            Please read these 9 important rules before creating live GST invoices. You can reopen this notice anytime from <strong>Help &amp; Guide</strong>.
          </div>

          <ul className="space-y-2">
            {IMPORTANT_RULES.map((rule, idx) => (
              <li
                key={rule.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-[var(--hover)] border border-[var(--border)] text-xs sm:text-[13px] leading-relaxed"
              >
                <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[#111827] font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="text-[var(--text)] font-medium">{rule.text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--border)] bg-[var(--card-bg)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          {showHelpLink ? (
            <Link
              to="/help"
              onClick={onDismiss}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--hover)] hover:bg-[var(--border)] text-[var(--text)] text-xs font-bold border border-[var(--border)] transition-colors"
            >
              <HelpCircle className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span>Open Full Help &amp; Guide</span>
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}

          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>I Understand</span>
          </button>
        </div>
      </div>
    </div>
  );
}
