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
  X
} from 'lucide-react';
import { shareDocumentPdf } from '../utils/shareUtils';
import { useCachedPdf } from '../utils/useCachedPdf';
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
      <div className="min-h-screen bg-[#F4F5F6] flex flex-col items-center justify-center p-6 text-[#36454F]">
        <div className="flex items-center gap-3 mb-3">
          <img src="/logo.png" alt="Krishna Engineering" className="w-10 h-10 object-contain rounded-xl shadow-md bg-white p-0.5" />
          <span className="font-bold text-lg text-[#36454F]">Krishna Engineering</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-[#5C7A99]">
          <Loader2 className="w-5 h-5 animate-spin text-[#F2A104]" />
          <span>Loading Invoice details...</span>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-[#F4F5F6] p-6 flex items-center justify-center text-[#36454F]">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-xl border border-slate-200 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-bold text-[#36454F]">Invoice Not Found</h2>
          <p className="text-xs text-[#5C7A99]">{error || 'The requested invoice does not exist or has been deleted.'}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl bg-[#36454F] text-white text-xs font-bold hover:bg-[#2c3840] transition-colors"
            >
              Back to Dashboard
            </Link>
            <Link
              to="/invoices"
              className="px-4 py-2 rounded-xl bg-[#F4F5F6] text-[#5C7A99] text-xs font-bold border border-slate-200 hover:bg-slate-200 transition-colors"
            >
              View History
            </Link>
          </div>
        </div>
      </div>
    );
  }


  return (
    <motion.div 
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen bg-[#F4F5F6] text-[#36454F] flex flex-col font-sans pb-16 print:pb-0 print:min-h-0 print:bg-white"
    >
      
      {/* Action Header Navbar (Hidden on Print) */}
      <header className="bg-[#36454F] text-white shadow-md sticky top-0 z-30 print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Left Navigation Links */}
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 border border-white/10"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Dashboard</span>
            </Link>
            <Link
              to="/invoices"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 border border-white/10 hidden sm:inline-flex"
            >
              <span>Invoice History</span>
            </Link>
            <Link
              to="/materials"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 border border-white/10 hidden sm:inline-flex"
            >
              <span>Materials</span>
            </Link>
          </div>

          {/* Center Title */}
          <div className="text-center hidden md:block">
            <div className="flex items-center justify-center gap-2">
              <span className="text-xs text-[#5C7A99] uppercase tracking-wider font-bold">Viewing GST Invoice</span>
              {duplicatedFrom && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200 border border-purple-400/40">
                  <Copy className="w-3 h-3 text-purple-300" />
                  Duplicated from {duplicatedFrom}
                </span>
              )}
            </div>
            <span className="text-sm font-bold font-mono text-white">{invoice.invoice_no}</span>
          </div>

          {/* Mobile Invoice Number Badge */}
          <div className="md:hidden text-right">
            <span className="text-xs font-bold font-mono text-[#F2A104] bg-white/10 px-2.5 py-1 rounded-lg">
              {invoice.invoice_no}
            </span>
            {duplicatedFrom && (
              <span className="block text-[10px] font-bold text-purple-300 mt-0.5">
                Dup of {duplicatedFrom}
              </span>
            )}
          </div>

          {/* Desktop Right Action Buttons */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              onClick={() => navigate(`/invoice/${id}/edit`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#5C7A99] hover:bg-[#4a6480] text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit Invoice</span>
            </button>
            <button
              onClick={handleDuplicate}
              disabled={duplicatingId === invoice.id}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
              title="Duplicate"
            >
              {duplicatingId === invoice.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Duplicate</span>
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F2A104] hover:bg-[#d88f00] text-[#36454F] text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download PDF / Print</span>
            </button>
            <button
              onClick={handleWhatsAppShare}
              disabled={isPreparingPdf || !pdfBlob || isSharing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
              title="Share PDF via WhatsApp (Choose WhatsApp / Gmail in the next screen)"
            >
              {isPreparingPdf || isSharing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5" />
              )}
              <span>{isPreparingPdf ? 'Preparing PDF...' : 'Share via WhatsApp'}</span>
            </button>
            <button
              onClick={handleEmailShare}
              disabled={isPreparingPdf || !pdfBlob || isSharing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
              title="Share PDF via Email (Choose WhatsApp / Gmail in the next screen)"
            >
              {isPreparingPdf || isSharing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Mail className="w-3.5 h-3.5" />
              )}
              <span>{isPreparingPdf ? 'Preparing PDF...' : 'Share via Email'}</span>
            </button>
          </div>

        </div>
      </header>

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
          <div className="bg-purple-50 border border-purple-200 p-3.5 rounded-xl shadow-xs flex items-center justify-between text-xs text-purple-900 font-semibold animate-fade-in">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-purple-100 rounded-lg text-purple-700">
                <Copy className="w-4 h-4" />
              </div>
              <div>
                <span>This invoice was duplicated from <strong>{duplicatedFrom}</strong>.</span>
                <span className="block text-[11px] text-purple-600 font-normal">
                  Items, buyer details, and rates were copied from the source invoice.
                </span>
              </div>
            </div>
            <span className="text-[11px] text-purple-700 bg-purple-100/90 border border-purple-200 px-2.5 py-1 rounded-lg font-bold shrink-0 hidden sm:inline-block">
              Duplicate Record
            </span>
          </div>
        </div>
      )}

      {/* Mobile Action Buttons Grid (Visible only on < md screens) */}
      <div className="md:hidden max-w-6xl w-full mx-auto px-3 pt-3 print:hidden">
        <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-2xl shadow-xs border border-slate-200/80">
          <button
            onClick={() => navigate(`/invoice/${id}/edit`)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#5C7A99] hover:bg-[#4a6480] text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Invoice</span>
          </button>
          <button
            onClick={handleDuplicate}
            disabled={duplicatingId === invoice.id}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
            title="Duplicate"
          >
            {duplicatingId === invoice.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>Duplicate</span>
          </button>
          <button
            onClick={handlePrint}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F2A104] hover:bg-[#d88f00] text-[#36454F] text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs col-span-2 sm:col-span-1"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
          <button
            onClick={handleWhatsAppShare}
            disabled={isPreparingPdf || !pdfBlob || isSharing}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
            title="Share PDF via WhatsApp"
          >
            {isPreparingPdf || isSharing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <MessageCircle className="w-3.5 h-3.5" />
            )}
            <span>{isPreparingPdf ? 'Preparing PDF...' : 'WhatsApp'}</span>
          </button>
          <button
            onClick={handleEmailShare}
            disabled={isPreparingPdf || !pdfBlob || isSharing}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
            title="Share PDF via Email"
          >
            {isPreparingPdf || isSharing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Mail className="w-3.5 h-3.5" />
            )}
            <span>{isPreparingPdf ? 'Preparing PDF...' : 'Email'}</span>
          </button>
          <p className="col-span-2 text-center text-[11px] text-[#5C7A99] font-medium pt-0.5">
            Choose WhatsApp / Gmail in the next screen
          </p>
        </div>
      </div>

      {/* GST Copy Type & View Controls (Print: hidden) */}
      <div className="max-w-6xl w-full mx-auto px-4 pt-3 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        {/* Copy Type Selector */}
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 px-2 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-[#5C7A99]" />
            <span>Copy:</span>
          </span>
          {[
            { id: 'ORIGINAL FOR RECIPIENT', label: 'Original', desc: 'Recipient' },
            { id: 'DUPLICATE FOR TRANSPORTER', label: 'Duplicate', desc: 'Transporter' },
            { id: 'TRIPLICATE FOR SUPPLIER', label: 'Triplicate', desc: 'Supplier' },
          ].map((item) => {
            const isSelected = copyType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCopyType(item.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? item.label === 'Duplicate'
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'bg-[#36454F] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={`Mark invoice document as ${item.id}`}
              >
                {item.label === 'Duplicate' && <Copy className="w-3 h-3" />}
                <span>{item.label}</span>
                <span className={`text-[10px] font-normal ${isSelected ? 'text-white/80' : 'text-slate-400'} hidden sm:inline`}>
                  ({item.desc})
                </span>
              </button>
            );
          })}
        </div>

        {/* View Zoom Mode Controls */}
        <div className="flex items-center gap-2">
          {copyType === 'DUPLICATE FOR TRANSPORTER' && (
            <span className="text-xs font-bold text-purple-700 bg-purple-100/90 border border-purple-200 px-2.5 py-1 rounded-lg flex items-center gap-1 animate-fade-in">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>DUPLICATE FOR TRANSPORTER</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsFullSize(!isFullSize)}
            className="font-bold text-[#36454F] hover:text-[#F2A104] bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs cursor-pointer min-h-[36px] flex items-center gap-1.5 active:scale-95 transition-all text-xs"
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

      {/* Email Share Modal */}
      <ShareEmailModal
        isOpen={!!shareEmailData}
        onClose={() => setShareEmailData(null)}
        shareData={shareEmailData}
      />

    </motion.div>
  );
}
