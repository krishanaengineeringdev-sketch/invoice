import React, { useMemo, useState } from 'react';
import Navbar from './Navbar';
import ImportantNoticeModal from './ImportantNoticeModal';
import {
  APP_VERSION,
  LAST_UPDATED,
  IMPORTANT_RULES,
  GUIDE_SECTIONS,
} from '../data/helpGuideData';
import {
  HelpCircle,
  AlertTriangle,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Printer,
  Rocket,
  FileText,
  ClipboardList,
  Truck,
  Users,
  Boxes,
  Settings,
  RefreshCw,
  ShieldCheck,
  Wrench,
  PhoneCall,
  Maximize2,
  Minimize2,
  Eye,
} from 'lucide-react';

const ICON_MAP = {
  Rocket,
  FileText,
  ClipboardList,
  Truck,
  Users,
  Boxes,
  Settings,
  RefreshCw,
  ShieldCheck,
  Wrench,
  PhoneCall,
};

export default function HelpGuidePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState(() => new Set(['getting-started', 'invoices']));
  const [isImportantModalOpen, setIsImportantModalOpen] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.filter((sec) => {
      const inTitle = sec.title.toLowerCase().includes(normalizedQuery);
      const inTamil = sec.tamil.toLowerCase().includes(normalizedQuery);
      const inSteps = sec.steps.some((step) => step.toLowerCase().includes(normalizedQuery));
      return inTitle || inTamil || inSteps;
    });
  }, [normalizedQuery]);

  const toggleSection = (id) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const allExpanded =
    filteredSections.length > 0 && filteredSections.every((sec) => openIds.has(sec.id));

  const toggleExpandAll = () => {
    if (allExpanded) {
      setOpenIds(new Set());
    } else {
      setOpenIds(new Set(filteredSections.map((sec) => sec.id)));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="help-guide-print-root min-h-screen bg-[var(--page-bg)] text-[var(--text)] flex flex-col">
      <Navbar activeTab="help" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Page Header */}
        <section className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-amber-100/80 dark:bg-amber-400/20 text-amber-700 dark:text-[#FBBF24] flex items-center justify-center shrink-0 border border-amber-200/70 dark:border-amber-500/30">
              <HelpCircle className="w-6 h-6" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--text)] font-heading leading-tight">
                Help &amp; User Guide
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                Quick step-by-step instructions for Krishna Engineering GST Portal
              </p>
              <p className="text-[11px] font-medium text-[var(--link-text)] mt-0.5">
                பயன்பாட்டு வழிகாட்டி — எளிய தமிழ் மற்றும் ஆங்கில குறிப்புகள்
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="print:hidden min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-extrabold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>Print / Save as PDF</span>
          </button>
        </section>

        {/* Highlighted 'Important - Please Read' Card */}
        <section
          aria-labelledby="important-card-heading"
          className="bg-[var(--card-bg)] border-2 border-[var(--primary)] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 break-inside-avoid"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--primary)] text-[#111827] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <h2
                  id="important-card-heading"
                  className="text-base sm:text-lg font-bold text-[var(--text)] font-heading"
                >
                  Important – Please Read
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  முக்கிய விதிகள் — தினசரி பயன்பாட்டிற்கு முன் கவனிக்கவும்
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsImportantModalOpen(true)}
              className="print:hidden min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Eye className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span>Reopen Popup Card</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {IMPORTANT_RULES.map((rule, idx) => (
              <div
                key={rule.id}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 text-xs sm:text-[13px] leading-relaxed"
              >
                <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-[#111827] font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="text-[var(--text)] font-medium">{rule.text}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Search & Expand Controls */}
        <section className="print:hidden bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guide topics (e.g. IGST, WhatsApp, backup, Challan, Chrome)..."
              aria-label="Search Help & Guide"
              className="w-full min-h-[44px] pl-10 pr-10 py-2.5 rounded-xl border text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={toggleExpandAll}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--hover)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            {allExpanded ? (
              <>
                <Minimize2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span>Collapse All</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-[var(--primary)] shrink-0" />
                <span>Expand All</span>
              </>
            )}
          </button>
        </section>

        {/* Guide Sections Accordion */}
        <section className="space-y-3">
          {filteredSections.length === 0 ? (
            <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-bold text-[var(--text)]">
                No guide topics matched "{searchQuery}"
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Try another keyword like invoice, IGST, buyer, PDF, or backup.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[44px] mt-2 px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[#111827] text-xs font-bold cursor-pointer"
              >
                Show All Sections
              </button>
            </div>
          ) : (
            filteredSections.map((section) => {
              const Icon = ICON_MAP[section.icon] || HelpCircle;
              const isOpen = normalizedQuery.length > 0 || openIds.has(section.id);

              return (
                <article
                  key={section.id}
                  className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl shadow-xs overflow-hidden break-inside-avoid"
                >
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    aria-expanded={isOpen}
                    className="w-full min-h-[56px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--hover)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-200/75 text-slate-700 dark:bg-[#CBD5E1]/15 dark:text-[#CBD5E1] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" strokeWidth={2} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-[var(--text)] font-heading leading-snug">
                          {section.title}
                        </h3>
                        <p className="text-[11px] sm:text-xs text-[var(--text-muted)] font-medium mt-0.5 leading-snug">
                          {section.tamil}
                        </p>
                      </div>
                    </div>

                    <span className="print:hidden w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] shrink-0">
                      {isOpen ? (
                        <ChevronUp className="w-5 h-5" />
                      ) : (
                        <ChevronDown className="w-5 h-5" />
                      )}
                    </span>
                  </button>

                  {/* Body: visible when open on screen, and always shown when printing */}
                  <div
                    className={`${
                      isOpen ? 'block' : 'hidden print:block'
                    } px-4 sm:px-5 pb-4 pt-2 border-t border-[var(--border)]`}
                  >
                    <ul className="space-y-2.5 pl-1">
                      {section.steps.map((step, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2.5 text-xs sm:text-sm text-[var(--text)] leading-relaxed"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shrink-0 mt-2" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>

                    {section.isSupport && (
                      <div className="mt-3 p-3 rounded-xl bg-[var(--hover)] border border-[var(--border)] text-[11px] text-[var(--text-muted)]">
                        Note: Update the support contact name, phone number, and email placeholders in{' '}
                        <code className="font-mono text-[var(--text)]">src/data/helpGuideData.js</code> before client handoff.
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Footer */}
        <footer className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>
            Krishna Engineering GST Portal · App version{' '}
            <strong className="text-[var(--text)] font-mono">v{APP_VERSION}</strong>
          </span>
          <span>
            Last updated: <strong className="text-[var(--text)]">{LAST_UPDATED}</strong>
          </span>
        </footer>
      </main>

      <ImportantNoticeModal
        isOpen={isImportantModalOpen}
        onDismiss={() => setIsImportantModalOpen(false)}
        showHelpLink={false}
      />
    </div>
  );
}
