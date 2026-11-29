import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, 
  ArrowLeft, 
  Pencil, 
  Printer, 
  ClipboardList, 
  ShieldCheck, 
  Calendar, 
  Loader2, 
  FileCheck,
  ArrowRight,
  Sparkles,
  MessageCircle,
  Mail,
  CheckCircle2,
  AlertCircle,
  X,
  LayoutDashboard,
  FileText
} from 'lucide-react';
import { shareDocumentPdf } from '../utils/shareUtils';
import { useCachedPdf } from '../utils/useCachedPdf';
import { PreviewTopBar, PreviewBottomBar } from './PreviewToolbar';
import ShareEmailModal from './ShareEmailModal';
import { numberToWords } from '../utils/numberToWords';
import InvoiceTemplate from './InvoiceTemplate';

export default function QuotationPreviewPage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [quotation, setQuotation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [shareToast, setShareToast] = useState(null);
  const [shareError, setShareError] = useState(null);
  const [shareEmailData, setShareEmailData] = useState(null);
  const [error, setError] = useState(null);

  // Convert Modal State
  const [isConverting, setIsConverting] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [convertError, setConvertError] = useState(null);
  const [isFullSize, setIsFullSize] = useState(false);
  const templateRef = useRef(null);

  const { pdfBlob, isPreparingPdf } = useCachedPdf(templateRef, [quotation]);

  useEffect(() => {
    const fetchQuotationDetails = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          navigate('/login', { replace: true });
          return;
        }

        const { data, error: fetchErr } = await supabase
          .from('quotations')
          .select('*, clients(*), quotation_items(*)')
          .eq('id', id)
          .single();

        if (fetchErr || !data) {
          console.error('Error fetching quotation:', fetchErr);
          setError(fetchErr?.message || 'Quotation not found.');
          setQuotation(null);
        } else {
          setQuotation(data);
        }
      } catch (err) {
        console.error('Unexpected exception loading quotation:', err);
        setError('Error connecting to database.');
        setQuotation(null);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchQuotationDetails();
    } else {
      setError('Invalid Quotation ID.');
      setIsLoading(false);
    }
  }, [id, navigate]);

  const handlePrint = () => {
    window.print();
  };

  const triggerShare = async (channel) => {
    if (!quotation || !pdfBlob || isPreparingPdf || isSharing) return;
    setIsSharing(true);
    setShareToast(null);
    setShareError(null);
    try {
      await shareDocumentPdf({
        channel,
        pdfBlob,
        type: 'Quotation',
        number: quotation.quotation_no,
        date: formatDate(quotation.quotation_date),
        amount: quotation.total_amount,
        buyerName: quotation.clients?.name || '',
        buyerPhone: quotation.clients?.phone || '',
        buyerEmail: quotation.clients?.email || '',
        onToast: (msg) => {
          setShareToast(msg);
          setTimeout(() => setShareToast(null), 5000);
        },
        onError: (errMsg) => {
          setShareError(errMsg);
          setTimeout(() => setShareError(null), 5000);
        }
      });
    } finally {
      setIsSharing(false);
    }
  };

  const handleWhatsAppShare = () => triggerShare('whatsapp');
  const handleEmailShare = () => triggerShare('email');

  // Convert Quotation to Invoice
  const handleConvertQuotation = async () => {
    if (!quotation) return;
    setIsConverting(true);
    setConvertError(null);

    try {
      const year = new Date().getFullYear();
      const nextYearShort = String(year + 1).slice(-2);
      const finYear = `${year}-${nextYearShort}`;

      const { data: latestInvoices } = await supabase
        .from('invoices')
        .select('invoice_no')
        .order('created_at', { ascending: false })
        .limit(10);

      let nextCount = 1;
      if (latestInvoices && latestInvoices.length > 0) {
        const matches = latestInvoices
          .map((inv) => {
            const m = inv.invoice_no?.match(/KE-(\d+)\//);
            return m ? parseInt(m[1], 10) : 0;
          })
          .filter(Boolean);
        if (matches.length > 0) {
          nextCount = Math.max(...matches) + 1;
        }
      }
      const newInvoiceNo = `KE-${nextCount}/${finYear}`;

      const invoicePayload = {
        invoice_no: newInvoiceNo,
        invoice_date: new Date().toISOString().split('T')[0],
        client_id: quotation.client_id,
        buyer_name: quotation.clients?.name || null,
        buyer_address: quotation.clients?.address || null,
        buyer_gstin: quotation.clients?.gstin || null,
        tax_type: quotation.tax_type || 'cgst_sgst',
        cgst_amount: quotation.cgst_amount || 0,
        sgst_amount: quotation.sgst_amount || 0,
        igst_amount: quotation.igst_amount || 0,
        place_of_supply_code: quotation.place_of_supply_code || null,
        place_of_supply_name: quotation.place_of_supply_name || null,
        rounded_off: quotation.rounded_off || 0,
        total_amount: quotation.total_amount || 0,
        status: 'pending',
        payment_mode: '30 Days Net',
        quotation_id: quotation.id
      };

      const stripMissing = (err, obj) => {
        const msg = String(err?.message || '');
        if (err?.code === '42703' || err?.code === 'PGRST204' || msg.includes('schema cache') || msg.includes('does not exist')) {
          for (const col of [
            'quotation_id',
            'buyer_name',
            'buyer_address',
            'buyer_gstin',
            'tax_type',
            'igst_amount',
            'place_of_supply_code',
            'place_of_supply_name'
          ]) {
            if (msg.includes(col) && Object.prototype.hasOwnProperty.call(obj, col)) {
              delete obj[col];
              return true;
            }
          }
        }
        return false;
      };

      let newInvoice = null;
      let invInsertErr = null;
      for (let attempt = 0; attempt < 9; attempt++) {
        const res = await supabase
          .from('invoices')
          .insert(invoicePayload)
          .select()
          .single();
        newInvoice = res.data;
        invInsertErr = res.error;
        if (!invInsertErr || !stripMissing(invInsertErr, invoicePayload)) break;
      }

      if (invInsertErr || !newInvoice) {
        throw new Error(invInsertErr?.message || 'Failed to generate invoice.');
      }

      const qItems = quotation.quotation_items || [];
      if (qItems.length > 0) {
        const lineItemsArray = qItems.map((item) => ({
          invoice_id: newInvoice.id,
          description: item.description,
          hsn_sac: item.hsn_sac,
          quantity: item.quantity,
          rate: item.rate,
          per: item.per,
          discount: item.discount,
          amount: item.amount
        }));

        await supabase.from('invoice_items').insert(lineItemsArray);
      }

      await supabase
        .from('quotations')
        .update({ status: 'converted' })
        .eq('id', quotation.id);

      setShowConvertModal(false);
      setIsConverting(false);
      navigate(`/invoice/${newInvoice.id}/edit`);
    } catch (err) {
      console.error('Conversion exception:', err);
      setConvertError(err.message || 'Error converting quotation to invoice.');
      setIsConverting(false);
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
          <span>Loading Quotation details...</span>
        </div>
      </div>
    );
  }

  if (error || !quotation) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] p-6 flex items-center justify-center text-[var(--text)]">
        <div className="max-w-md w-full bg-[var(--card-bg)] rounded-2xl p-8 shadow-xl border border-[var(--border)] text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 dark:text-rose-400 mx-auto" />
          <h2 className="text-xl font-bold text-[var(--text)]">Quotation Not Found</h2>
          <p className="text-xs text-[var(--text-muted)]">{error || 'The requested quotation does not exist.'}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/quotations"
              className="px-4 py-2 rounded-xl bg-[var(--navbar-bg)] text-[var(--navbar-text)] text-xs font-bold hover:bg-gray-600 transition-colors"
            >
              Back to Quotations
            </Link>
          </div>
        </div>
      </div>
    );
  }



  const quotationActions = [
    {
      key: 'edit',
      label: 'Edit',
      title: 'Edit Quotation',
      icon: Pencil,
      variant: 'slate',
      to: `/quotation/${id}/edit`
    },
    ...(quotation.status !== 'converted'
      ? [{
          key: 'convert',
          label: 'To Invoice',
          title: 'Convert to Invoice',
          icon: FileCheck,
          variant: 'indigo',
          onClick: () => setShowConvertModal(true)
        }]
      : []),
    {
      key: 'print',
      label: 'PDF / Print',
      title: 'Print / Download PDF',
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
      {/* Unified Action Navbar */}
      <PreviewTopBar
        navLinks={[
          { label: 'Quotations', title: 'Quotations', to: '/quotations', icon: ArrowLeft },
          { label: 'Dashboard', title: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Invoices', title: 'Invoice History', to: '/invoices', icon: FileText }
        ]}
        backTo="/quotations"
        backTitle="Back to Quotations"
        docLabel="QUOTATION"
        docNumber={quotation.quotation_no}
        docIcon={ClipboardList}
        actions={quotationActions}
      />

      {/* Share Toast & Error Banners */}
      {shareToast && (
        <div className="max-w-[1440px] w-full mx-auto px-3 min-[900px]:px-6 pt-3 print:hidden">
          <div className="bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-md flex items-center justify-between text-xs font-bold">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{shareToast}</span>
            </div>
            <button onClick={() => setShareToast(null)} className="p-1 hover:bg-white/20 rounded-lg cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {shareError && (
        <div className="max-w-[1440px] w-full mx-auto px-3 min-[900px]:px-6 pt-3 print:hidden">
          <div className="bg-rose-500 text-white px-5 py-3 rounded-xl shadow-md flex items-center justify-between text-xs font-bold">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{shareError}</span>
            </div>
            <button onClick={() => setShareError(null)} className="p-1 hover:bg-white/20 rounded-lg cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* View Mode Hint & Full Size Toggle */}
      <div className="max-w-[1440px] w-full mx-auto px-3 min-[900px]:px-6 pt-3 flex items-center justify-between gap-2 text-xs print:hidden">
        <span className="text-[11px] text-[var(--text-muted)] font-medium">
          Choose WhatsApp / Gmail in the next screen
        </span>
        <button
          type="button"
          onClick={() => setIsFullSize(!isFullSize)}
          className="font-bold text-[var(--text)] hover:text-[var(--primary)] bg-[var(--card-bg)] px-3.5 h-[44px] rounded-xl border border-[var(--border)] shadow-2xs cursor-pointer flex items-center gap-1.5 active:scale-95 transition-all text-xs whitespace-nowrap ml-auto"
        >
          {isFullSize ? 'Fit to Screen' : '100% Full Size'}
        </button>
      </div>

      {/* Main Printable Quotation Document */}
      <main className="flex-1 w-full mx-auto p-2 sm:p-6 lg:p-8 print:p-0">
        <div className="w-full overflow-x-auto md:overflow-visible flex justify-center">
          <div ref={templateRef} className={`invoice-scale-wrapper ${isFullSize ? 'full-size' : ''}`}>
            <InvoiceTemplate data={quotation} type="quotation" />
          </div>
        </div>
      </main>

      {/* Sticky Bottom Action Bar (<900px) */}
      <PreviewBottomBar actions={quotationActions} />

      {/* Convert Modal */}
      <AnimatePresence>
        {showConvertModal && (
          <div className="fixed inset-0 bg-black/55 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--card-bg)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-[var(--border)]"
            >
              <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-300">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text)] text-base">Convert Quotation to Invoice?</h3>
                  <p className="text-xs text-[var(--text-muted)]">{quotation.quotation_no}</p>
                </div>
              </div>

              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                This will instantly generate a new GST Tax Invoice with pre-filled line items from this quotation.
              </p>

              {convertError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800/70 rounded-xl text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  {convertError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConvertModal(false)}
                  disabled={isConverting}
                  className="px-4 py-2 rounded-xl bg-[var(--hover)] text-[var(--text-muted)] font-bold text-xs hover:bg-[var(--border)] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConvertQuotation}
                  disabled={isConverting}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md flex items-center gap-2 cursor-pointer"
                >
                  {isConverting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Converting...</span>
                    </>
                  ) : (
                    <>
                      <FileCheck className="w-4 h-4" />
                      <span>Confirm & Create Invoice</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Email Share Modal */}
      <ShareEmailModal
        isOpen={!!shareEmailData}
        onClose={() => setShareEmailData(null)}
        shareData={shareEmailData}
      />

    </motion.div>
  );
}
