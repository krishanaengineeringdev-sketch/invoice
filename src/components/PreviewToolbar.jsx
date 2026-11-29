import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Copy, Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  slate: 'bg-[#5C7A99] hover:bg-[#4a6480] text-white',
  purple: 'bg-purple-600 hover:bg-purple-700 text-white',
  indigo: 'bg-indigo-600 hover:bg-indigo-700 text-white',
  amber: 'bg-[#F2A104] hover:bg-[#d88f00] text-[#36454F]',
  emerald: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  sky: 'bg-sky-600 hover:bg-sky-700 text-white',
};

/**
 * Shared two-zone sticky top action bar (>=900px) and <900px sticky bottom bar
 * used consistently by InvoicePreviewPage, QuotationPreviewPage, and DeliveryChallanPreviewPage.
 */
export function PreviewTopBar({
  navLinks = [],
  backTo = '/dashboard',
  backTitle = 'Back',
  docLabel = 'DOCUMENT',
  docNumber = '',
  docIcon: DocIcon,
  duplicatedFrom = null,
  actions = []
}) {
  return (
    <header className="bg-[#36454F] dark:bg-slate-900 text-white shadow-md sticky top-0 z-30 w-full overflow-x-clip border-b border-transparent dark:border-slate-800 print:hidden">
      <div className="max-w-[1440px] mx-auto px-3 min-[900px]:px-6 h-16 flex items-center justify-between gap-4 flex-nowrap">

        {/* Left Zone: Navigation + Inline Document Info */}
        <div className="flex items-center gap-[8px] min-w-0 shrink-0">
          {/* <900px Back Arrow */}
          <Link
            to={backTo}
            title={backTitle}
            className="min-[900px]:hidden inline-flex items-center justify-center h-[40px] w-[40px] rounded-[10px] bg-white/10 hover:bg-white/20 text-white transition-colors border border-white/10 shrink-0"
          >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={2} />
          </Link>

          {/* >=900px Compact Nav Buttons */}
          <nav aria-label="Document Preview Navigation" className="hidden min-[900px]:flex items-center gap-[6px] shrink-0">
            {navLinks.map((link) => {
              const NavIcon = link.icon;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  title={link.title || link.label}
                  className="inline-flex items-center gap-[8px] h-[40px] px-3 xl:px-[14px] rounded-[10px] bg-white/10 hover:bg-white/20 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold whitespace-nowrap transition-colors border border-white/10 dark:border-slate-700 shrink-0"
                >
                  {NavIcon && <NavIcon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />}
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          <div
            className="hidden min-[900px]:block h-7 w-px bg-white/15 dark:bg-slate-700 mx-0.5 shrink-0"
            aria-hidden="true"
          />

          {/* Document Info Block (Inline icon + compact muted label above & number below; 1-line on mobile) */}
          <div className="flex items-center gap-2 whitespace-nowrap min-w-0 shrink-0">
            {DocIcon && (
              <DocIcon className="hidden min-[900px]:block w-[18px] h-[18px] text-[#F2A104] shrink-0" strokeWidth={2} />
            )}
            <div className="leading-tight whitespace-nowrap">
              <span className="hidden min-[900px]:block text-[10px] uppercase tracking-wider font-bold text-slate-300 dark:text-slate-400">
                {docLabel}
              </span>
              <span className="text-sm font-bold font-mono text-[#F2A104] min-[900px]:text-white block whitespace-nowrap">
                {docNumber}
              </span>
            </div>
            {duplicatedFrom && (
              <span
                title={`Duplicated from ${duplicatedFrom}`}
                className="hidden 2xl:inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200 border border-purple-400/40 whitespace-nowrap"
              >
                <Copy className="w-3 h-3 text-purple-300 shrink-0" />
                <span>Dup · {duplicatedFrom}</span>
              </span>
            )}
          </div>
        </div>

        {/* Right Zone: Action Buttons (>=900px; icon-only 900-1279px except PDF / Print) */}
        <div className="hidden min-[900px]:flex items-center gap-[8px] shrink-0">
          {actions.map((action) => {
            const Icon = action.icon;
            const colorCls = VARIANT_CLASSES[action.variant] || VARIANT_CLASSES.slate;
            const keepText = Boolean(action.keepTextOnMedium);
            const sizeCls = keepText
              ? 'px-[14px]'
              : 'w-[40px] xl:w-auto px-0 xl:px-[14px]';
            const labelCls = keepText ? '' : 'hidden xl:inline';

            const commonClassName = `inline-flex items-center justify-center gap-[8px] h-[40px] ${sizeCls} rounded-[10px] ${colorCls} text-[14px] font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed shrink-0`;

            const content = (
              <>
                {action.loading ? (
                  <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" strokeWidth={2} />
                ) : (
                  Icon && <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                )}
                <span className={labelCls}>{action.label}</span>
              </>
            );

            if (action.to) {
              return (
                <Link
                  key={action.key}
                  to={action.to}
                  title={action.title || action.label}
                  className={commonClassName}
                >
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={action.key}
                type="button"
                onClick={action.onClick}
                disabled={action.disabled}
                title={action.title || action.label}
                className={commonClassName}
              >
                {content}
              </button>
            );
          })}
        </div>

      </div>
    </header>
  );
}

/**
 * Sticky bottom bar shown below 900px with 44px tap targets and icon + short label.
 */
export function PreviewBottomBar({ actions = [] }) {
  return (
    <div className="min-[900px]:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-1.5 py-2 print:hidden">
      <div className="max-w-2xl mx-auto flex items-center justify-between gap-1 overflow-x-auto">
        {actions.map((action) => {
          const Icon = action.icon;
          const colorCls = VARIANT_CLASSES[action.variant] || VARIANT_CLASSES.slate;
          const cls = `flex-1 min-w-[54px] min-h-[44px] inline-flex flex-col items-center justify-center gap-0.5 px-1 py-1 rounded-[10px] ${colorCls} text-[10px] font-semibold whitespace-nowrap active:scale-95 cursor-pointer disabled:opacity-60`;
          const label = action.mobileLabel || action.label;

          const content = (
            <>
              {action.loading ? (
                <Loader2 className="w-[18px] h-[18px] animate-spin shrink-0" strokeWidth={2} />
              ) : (
                Icon && <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              )}
              <span>{label}</span>
            </>
          );

          if (action.to) {
            return (
              <Link
                key={action.key}
                to={action.to}
                title={action.title || action.label}
                className={cls}
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={action.key}
              type="button"
              onClick={action.onClick}
              disabled={action.disabled}
              title={action.title || action.label}
              className={cls}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
