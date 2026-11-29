import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { 
  ArrowLeft, 
  Pencil, 
  Printer, 
  Truck, 
  Loader2, 
  AlertCircle,
  FileCheck,
  MessageCircle,
  Mail,
  CheckCircle2,
  X,
  Copy
} from 'lucide-react';
import { shareDocumentPdf, formatChallanAmountSummary } from '../utils/shareUtils';
import { useCachedPdf } from '../utils/useCachedPdf';
import ShareEmailModal from './ShareEmailModal';
import { motion } from 'framer-motion';
import InvoiceTemplate from './InvoiceTemplate';
import { getChallanFromDexie, syncChallanToDexie } from '../db/dexieDb';

export default function DeliveryChallanPreviewPage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [challan, setChallan] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [shareToast, setShareToast] = useState(null);
  const [shareError, setShareError] = useState(null);
  const [shareEmailData, setShareEmailData] = useState(null);
  const [error, setError] = useState(null);
  const [isFullSize, setIsFullSize] = useState(false);
  const templateRef = useRef(null);

  const { pdfBlob, isPreparingPdf } = useCachedPdf(templateRef, [challan]);

  useEffect(() => {
    const fetchChallanDetails = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          navigate('/login', { replace: true });
          return;
        }

        const { data, error: fetchErr } = await supabase
          .from('delivery_challans')
          .select('*, clients(*), delivery_challan_items(*)')
          .eq('id', id)
          .single();

        const dexieRecord = await getChallanFromDexie(id);
        let finalData = data;

        if (finalData) {
          if ((finalData.total_manual === undefined || finalData.total_manual === null) && dexieRecord) {
            finalData.total_manual = dexieRecord.total_manual;
            finalData.total_text = dexieRecord.total_text;
          }
          if ((finalData.total_amount_label === undefined || finalData.total_amount_label === null) && dexieRecord) {
            finalData.total_amount_label = dexieRecord.total_amount_label;
          }
          if ((finalData.total_amount_text === undefined || finalData.total_amount_text === null) && dexieRecord) {
            finalData.total_amount_text = dexieRecord.total_amount_text;
          }
          // Sync Dexie with latest data from Supabase
          await syncChallanToDexie(finalData, finalData.delivery_challan_items);
        } else if (dexieRecord) {
          // Fallback to local Dexie database if offline or record not in Supabase
          finalData = dexieRecord;
        }

        if (!finalData) {
          console.error('Error fetching delivery challan for preview:', fetchErr);
          setError(fetchErr?.message || 'Failed to load delivery challan record.');
          setChallan(null);
        } else {
          setChallan(finalData);
        }
      } catch (err) {
        console.error('Unexpected exception loading delivery challan:', err);
        setError('Error connecting to database.');
        setChallan(null);
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchChallanDetails();
    } else {
      setError('Invalid Delivery Challan ID.');
      setIsLoading(false);
    }
  }, [id, navigate]);

  const handlePrint = () => {
    window.print();
  };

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

  const triggerShare = async (channel) => {
    if (!challan || !pdfBlob || isPreparingPdf || isSharing) return;
    setIsSharing(true);
    setShareToast(null);
    setShareError(null);
    try {
      const amountVal = formatChallanAmountSummary(challan);

      await shareDocumentPdf({
        channel,
        pdfBlob,
        type: 'Delivery Challan',
        number: challan.challan_no,
        date: formatDate(challan.challan_date),
        amount: amountVal,
        buyerName: challan.clients?.name || '',
        buyerPhone: challan.clients?.phone || '',
        buyerEmail: challan.clients?.email || '',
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

  const handleConvertToInvoice = () => {
    if (!challan) return;
    navigate(`/invoice/new?challanId=${challan.id}`);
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
          <span>Loading Delivery Challan...</span>
        </div>
      </div>
    );
  }

  if (error || !challan) {
    return (
      <div className="min-h-screen bg-[#F4F5F6] p-6 flex items-center justify-center text-[#36454F]">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-xl border border-slate-200 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-xl font-bold text-[#36454F]">Delivery Challan Not Found</h2>
          <p className="text-xs text-[#5C7A99]">{error || 'The requested challan does not exist or has been deleted.'}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/challans"
              className="px-4 py-2 rounded-xl bg-[#36454F] text-white text-xs font-bold hover:bg-[#2c3840] transition-colors"
            >
              Delivery Challan List
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl bg-[#F4F5F6] text-[#5C7A99] text-xs font-bold border border-slate-200 hover:bg-slate-200 transition-colors"
            >
              Back to Dashboard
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
              to="/challans"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 border border-white/10"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Challans</span>
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 border border-white/10 hidden sm:inline-flex"
            >
              <span>Dashboard</span>
            </Link>
            <Link
              to="/invoices"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 border border-white/10 hidden sm:inline-flex"
            >
              <span>Invoices</span>
            </Link>
          </div>

          {/* Center Title */}
          <div className="text-center hidden md:block">
            <span className="text-xs text-[#5C7A99] uppercase tracking-wider font-bold block flex items-center justify-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#F2A104]" />
              <span>Delivery Challan</span>
            </span>
            <span className="text-sm font-bold font-mono text-white">{challan.challan_no}</span>
          </div>

          {/* Mobile Challan Number Badge */}
          <div className="md:hidden text-right">
            <span className="text-xs font-bold font-mono text-[#F2A104] bg-white/10 px-2.5 py-1 rounded-lg">
              {challan.challan_no}
            </span>
          </div>

          {/* Desktop Right Action Buttons */}
          <div className="hidden md:flex items-center gap-2">
            {/* Convert to Invoice */}
            {challan.status !== 'converted' && (
              <button
                onClick={handleConvertToInvoice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs"
                title="Convert to GST Tax Invoice"
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>Convert to Invoice</span>
              </button>
            )}

            {/* Edit Challan */}
            <button
              onClick={() => navigate(`/challan/${id}/edit`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5C7A99] hover:bg-[#4a6480] text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>

            {/* Duplicate Challan */}
            <button
              onClick={() => navigate(`/challans/new?duplicateFrom=${challan.id}`, { state: { duplicateData: challan } })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs"
              title="Duplicate Delivery Challan"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate</span>
            </button>

            {/* Print / Download */}
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F2A104] hover:bg-[#d88f00] text-[#36454F] text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Download PDF / Print</span>
            </button>

            {/* WhatsApp */}
            <button
              onClick={handleWhatsAppShare}
              disabled={isPreparingPdf || !pdfBlob || isSharing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
              title="Share PDF via WhatsApp (Choose WhatsApp / Gmail in the next screen)"
            >
              {isPreparingPdf || isSharing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5" />
              )}
              <span>{isPreparingPdf ? 'Preparing PDF...' : 'Share via WhatsApp'}</span>
            </button>

            {/* Email */}
            <button
              onClick={handleEmailShare}
              disabled={isPreparingPdf || !pdfBlob || isSharing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all duration-150 hover:scale-[1.02] active:scale-95 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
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

      {/* Share Toast & Error Banners */}
      {shareToast && (
        <div className="max-w-6xl w-full mx-auto px-4 pt-3 print:hidden">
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
        <div className="max-w-6xl w-full mx-auto px-4 pt-3 print:hidden">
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

      {/* Mobile Action Buttons 2x2 Grid (Visible only on < md screens) */}
      <div className="md:hidden max-w-6xl w-full mx-auto px-3 pt-3 space-y-2 print:hidden">
        {challan.status !== 'converted' && (
          <button
            onClick={handleConvertToInvoice}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
          >
            <FileCheck className="w-4 h-4" />
            <span>Convert to Official GST Invoice</span>
          </button>
        )}
        <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-2xl shadow-xs border border-slate-200/80">
          <button
            onClick={() => navigate(`/challan/${id}/edit`)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#5C7A99] hover:bg-[#4a6480] text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Challan</span>
          </button>
          <button
            onClick={() => navigate(`/challans/new?duplicateFrom=${challan.id}`, { state: { duplicateData: challan } })}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
            title="Duplicate Delivery Challan"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>
          <button
            onClick={handlePrint}
            className="min-h-[44px] col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F2A104] hover:bg-[#d88f00] text-[#36454F] text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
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

      {/* Mobile View Mode Hint & Toggle (Fit to Screen vs Actual Size) */}
      <div className="md:hidden max-w-6xl w-full mx-auto px-4 pt-2.5 flex items-center justify-between text-[11px] text-[#5C7A99] print:hidden">
        <span className="font-semibold">
          {isFullSize ? 'Viewing: 100% Full Size (Scrollable)' : 'Viewing: Scaled to Screen'}
        </span>
        <button
          type="button"
          onClick={() => setIsFullSize(!isFullSize)}
          className="font-bold text-[#36454F] hover:text-[#F2A104] bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs cursor-pointer min-h-[36px] flex items-center gap-1 active:scale-95 transition-all"
        >
          {isFullSize ? 'Fit to Screen' : '100% Full Size'}
        </button>
      </div>

      {/* Main Printable Delivery Challan Document Container */}
      <main className="flex-1 w-full mx-auto p-2 sm:p-6 lg:p-8 print:p-0">
        <div className="w-full overflow-x-auto md:overflow-visible flex justify-center">
          <div ref={templateRef} className={`invoice-scale-wrapper ${isFullSize ? 'full-size' : ''}`}>
            <InvoiceTemplate data={challan} type="challan" />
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
