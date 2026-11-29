import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { 
  Building2, 
  ArrowLeft, 
  Pencil, 
  Printer, 
  Download, 
  FileText, 
  ShieldCheck, 
  Calendar, 
  Truck, 
  UserCheck, 
  Loader2, 
  AlertCircle,
  CheckCircle2,
  ListOrdered,
  MessageCircle,
  Mail,
  Copy,
  X,
  LayoutDashboard,
  Boxes
} from 'lucide-react';
import { shareDocumentPdf } from '../utils/shareUtils';
import { useCachedPdf } from '../utils/useCachedPdf';
import { PreviewTopBar, PreviewBottomBar } from './PreviewToolbar';
import ShareEmailModal from './ShareEmailModal';

import { numberToWords } from '../utils/numberToWords';
import { motion } from 'framer-motion';
import InvoiceTemplate from './InvoiceTemplate';

export default function InvoicePreviewPage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [invoice, setInvoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [shareToast, setShareToast] = useState(null);
  const [shareEmailData, setShareEmailData] = useState(null);
  const [error, setError] = useState(null);
  const [isFullSize, setIsFullSize] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState(null);
  const [duplicateToastError, setDuplicateToastError] = useState(null);
  const [copyType, setCopyType] = useState('ORIGINAL FOR RECIPIENT');
  const templateRef = useRef(null);

  const { pdfBlob, isPreparingPdf } = useCachedPdf(templateRef, [invoice, copyType]);

  const duplicatedFrom = invoice?.duplicated_from || (
    invoice?.supplier_ref && invoice.supplier_ref.toLowerCase().includes('duplicate')
      ? invoice.supplier_ref.replace(/^duplicated from\s*(invoice\s*)?/i, '')
      : null
  );

  useEffect(() => {
    const fetchInvoiceDetails = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          navigate('/login', { replace: true });
          return;
        }

        const { data, error: fetchErr } = await supabase
          .from('invoices')
          .select('*, clients(*), invoice_items(*)')
          .eq('id', id)
          .single();

        if (fetchErr) {
          console.error('Error fetching invoice for preview:', fetchErr);
          setError(fetchErr.message || 'Failed to load invoice record.');
          setInvoice(null);
        } else {
          setInvoice(data);
        }
      } catch (err) {
        console.error('Unexpected exception loading invoice:', err);
        setError('Error connecting to database.');
        setInvoice(null);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchInvoiceDetails();
    } else {
      setError('Invalid Invoice ID.');
      setIsLoading(false);
    }
  }, [id, navigate]);

  const handlePrint = () => {
    window.print();
  };

  const triggerShare = async (channel) => {
    if (!invoice || !pdfBlob || isPreparingPdf || isSharing) return;
    setIsSharing(true);
    setShareToast(null);
    try {
      await shareDocumentPdf({
        channel,
        pdfBlob,
        type: 'Invoice',
        number: invoice.invoice_no,
        date: formatDate(invoice.invoice_date),
        amount: invoice.total_amount,
        buyerName: invoice.buyer_name || invoice.clients?.name || invoice.client_name || '',
        buyerPhone: invoice.clients?.phone || '',
        buyerEmail: invoice.clients?.email || '',
        onToast: (msg) => {
          setShareToast(msg);
          setTimeout(() => setShareToast(null), 5000);
        },
        onError: (errMsg) => {
          setDuplicateToastError(errMsg);
          setTimeout(() => setDuplicateToastError(null), 5000);
        }
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleWhatsAppShare = () => triggerShare('whatsapp');
  const handleEmailShare = () => triggerShare('email');

  const handleDuplicate = async () => {
    if (!invoice || !invoice.id) return;
    setDuplicatingId(invoice.id);
    setDuplicateToastError(null);

    try {
      let fullInvoice = invoice;
      if (!invoice.invoice_items || invoice.invoice_items.length === 0) {
        const { data, error: fetchErr } = await supabase
          .from('invoices')
          .select('*, clients(*), invoice_items(*)')
          .eq('id', invoice.id)
          .single();

        if (fetchErr || !data) {
          throw new Error(fetchErr?.message || 'Failed to fetch invoice items for duplication.');
        }
        fullInvoice = data;
      }

      navigate(`/invoice/new?duplicateFrom=${invoice.id}`, {
        state: { duplicateData: fullInvoice }
      });
    } catch (err) {
      console.error('Error duplicating invoice:', err);
      setDuplicateToastError('Failed to duplicate invoice. Please check your network connection.');
      setTimeout(() => setDuplicateToastError(null), 5000);
    } finally {
      setDuplicatingId(null);
    }
  };

  // Helper date formatter
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] flex flex-col items-center justify-center p-6 text-[var(--text)]">
        <div className="flex items-center gap-3 mb-3">
          <img src="/logo.png" alt="Krishna Engineering" className="w-10 h-10 object-contain rounded-xl shadow-md bg-[var(--card-bg)] p-0.5" />
          <span className="font-bold text-lg text-[var(--text)]">Krishna Engineering</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
          <span>Loading Invoice details...</span>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] p-6 flex items-center justify-center text-[var(--text)]">
        <div className="max-w-md w-full bg-[var(--card-bg)] rounded-2xl p-8 shadow-xl border border-[var(--border)] text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 dark:text-rose-400 mx-auto" />
          <h2 className="text-xl font-bold text-[var(--text)]">Invoice Not Found</h2>
          <p className="text-xs text-[var(--text-muted)]">{error || 'The requested invoice does not exist or has been deleted.'}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl bg-[var(--navbar-bg)] text-[var(--navbar-text)] text-xs font-bold hover:bg-gray-600 transition-colors"
            >
              Back to Dashboard
            </Link>
            <Link
              to="/invoices"
              className="px-4 py-2 rounded-xl bg-[var(--hover)] text-[var(--text-muted)] text-xs font-bold border border-[var(--border)] hover:bg-[var(--border)] transition-colors"
            >
              View History
            </Link>
          </div>
        </div>
      </div>
    );
  }


  const invoiceActions = [
    {
      key: 'edit',
      label: 'Edit',
      title: 'Edit Invoice',
      icon: Pencil,
      variant: 'slate',
      onClick: () => navigate(`/invoice/${id}/edit`)
    },
    {
      key: 'duplicate',
      label: 'Duplicate',
      title: 'Duplicate Invoice',
      icon: Copy,
      variant: 'purple',
      loading: duplicatingId === invoice.id,
      disabled: duplicatingId === invoice.id,
      onClick: handleDuplicate
    },
    {
      key: 'print',
      label: 'PDF / Print',
      title: 'Download PDF / Print',
      icon: Printer,
      variant: 'amber',
      keepTextOnMedium: true,
      onClick: handlePrint
    },
    {
      key: 'whatsapp',
      label: isPreparingPdf ? 'Preparing PDF...' : 'WhatsApp',
      mobileLabel: isPreparingPdf ? 'PDF...' : 'WhatsApp',
      title: 'Share via WhatsApp (Choose WhatsApp / Gmail in the next screen)',
      icon: MessageCircle,
      variant: 'emerald',
      loading: isPreparingPdf || isSharing,
      disabled: isPreparingPdf || !pdfBlob || isSharing,
      onClick: handleWhatsAppShare
    },
    {
      key: 'email',
      label: isPreparingPdf ? 'Preparing PDF...' : 'Email',
      mobileLabel: isPreparingPdf ? 'PDF...' : 'Email',
      title: 'Share via Email (Choose WhatsApp / Gmail in the next screen)',
      icon: Mail,
      variant: 'sky',
      loading: isPreparingPdf || isSharing,
      disabled: isPreparingPdf || !pdfBlob || isSharing,
      onClick: handleEmailShare
    }
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-[var(--page-bg)] text-[var(--text)] flex flex-col font-sans pb-24 min-[900px]:pb-16 print:pb-0 print:min-h-0 print:bg-[var(--card-bg)]"
    >
      {/* Unified Action Header Navbar (Hidden on Print) */}
      <PreviewTopBar
        navLinks={[
          { label: 'Dashboard', title: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Invoices', title: 'Invoice History', to: '/invoices', icon: FileText },
          { label: 'Materials', title: 'Materials', to: '/materials', icon: Boxes }
        ]}
        backTo="/dashboard"
        backTitle="Back to Dashboard"
        docLabel="GST INVOICE"
        docNumber={invoice.invoice_no}
        docIcon={FileText}
        duplicatedFrom={duplicatedFrom}
        actions={invoiceActions}
      />

      {/* Share Toast Banner */}
      {shareToast && (
        <div className="max-w-6xl w-full mx-auto px-4 pt-3 print:hidden">
          <div className="bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-md flex items-center justify-between animate-fade-in text-xs font-bold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{shareToast}</span>
            </div>
            <button
              onClick={() => setShareToast(null)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Duplicate Error Toast Banner */}
      {duplicateToastError && (
        <div className="max-w-6xl w-full mx-auto px-4 pt-3 print:hidden">
          <div className="bg-rose-500 text-white px-5 py-3 rounded-xl shadow-md flex items-center justify-between animate-fade-in text-xs font-bold">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{duplicateToastError}</span>
            </div>
            <button
              onClick={() => setDuplicateToastError(null)}
              className="p-1 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Duplicated Source Info Banner */}
      {duplicatedFrom && (
        <div className="max-w-6xl w-full mx-auto px-4 pt-3 print:hidden">
          <div className="bg-purple-50 dark:bg-purple-950/45 border border-purple-200 dark:border-purple-700/60 p-3.5 rounded-xl shadow-xs flex items-center justify-between text-xs text-purple-900 dark:text-purple-200 font-semibold animate-fade-in">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-purple-100 dark:bg-purple-500/20 rounded-lg text-purple-700 dark:text-purple-300">
                <Copy className="w-4 h-4" />
              </div>
              <div>
                <span>This invoice was duplicated from <strong>{duplicatedFrom}</strong>.</span>
                <span className="block text-[11px] text-purple-600 dark:text-purple-300 font-normal">
                  Items, buyer details, and rates were copied from the source invoice.
                </span>
              </div>
            </div>
            <span className="text-[11px] text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-500/20/90 dark:bg-purple-500/20 border border-purple-200 dark:border-purple-700/60 px-2.5 py-1 rounded-lg font-bold shrink-0 hidden sm:inline-block">
              Duplicate Record
            </span>
          </div>
        </div>
      )}

      {/* GST Copy Type & View Controls (Print: hidden) */}
      <div className="max-w-[1440px] w-full mx-auto px-3 min-[900px]:px-6 pt-3 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        {/* Copy Type Selector */}
        <div className="flex flex-wrap items-center gap-1 bg-[var(--card-bg)] p-1 rounded-xl border border-[var(--border)] shadow-2xs min-h-[44px]">
          <span className="text-xs font-bold text-[var(--text-muted)] px-2 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>Copy:</span>
          </span>
          {[
            { id: 'ORIGINAL FOR RECIPIENT', label: 'Original (Recipient)' },
            { id: 'DUPLICATE FOR TRANSPORTER', label: 'Duplicate Copy (Transporter)' },
            { id: 'TRIPLICATE FOR SUPPLIER', label: 'Triplicate Copy (Supplier)' },
          ].map((item) => {
            const isSelected = copyType === item.id;
            const isDuplicateCopy = item.id === 'DUPLICATE FOR TRANSPORTER';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCopyType(item.id)}
                className={`h-[34px] px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  isSelected
                    ? isDuplicateCopy
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'bg-[var(--primary)] text-[#111827] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--hover)]'
                }`}
                title={`Mark invoice document as ${item.id}`}
              >
                {isDuplicateCopy && <Copy className="w-3 h-3 shrink-0" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* View Zoom Mode Controls */}
        <div className="flex items-center gap-3 ml-auto">
          <span className="hidden lg:inline text-[11px] text-[var(--text-muted)] font-medium whitespace-nowrap">
            Choose WhatsApp / Gmail in the next screen
          </span>
          <button
            type="button"
            onClick={() => setIsFullSize(!isFullSize)}
            className="font-bold text-[var(--text)] hover:text-[var(--primary)] bg-[var(--card-bg)] px-3.5 h-[44px] rounded-xl border border-[var(--border)] shadow-2xs cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all text-xs whitespace-nowrap"
          >
            {isFullSize ? 'Fit to Screen' : '100% Full Size'}
          </button>
        </div>
      </div>

      {/* Main Printable Tax Invoice Document Container */}
      <main className="flex-1 w-full mx-auto p-2 sm:p-6 lg:p-8 print:p-0">
        <div className="w-full overflow-x-auto md:overflow-visible flex justify-center">
          <div ref={templateRef} className={`invoice-scale-wrapper ${isFullSize ? 'full-size' : ''}`}>
            <InvoiceTemplate data={invoice} type="invoice" copyType={copyType} />
          </div>
        </div>
      </main>

      {/* Sticky Bottom Action Bar (<900px Mobile / Tablet) */}
      <PreviewBottomBar actions={invoiceActions} />

      {/* Email Share Modal */}
      <ShareEmailModal
        isOpen={!!shareEmailData}
        onClose={() => setShareEmailData(null)}
        shareData={shareEmailData}
      />

    </motion.div>
  );
}
