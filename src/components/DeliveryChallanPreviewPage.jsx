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
  Copy,
  LayoutDashboard,
  FileText
} from 'lucide-react';
import { shareDocumentPdf, formatChallanAmountSummary } from '../utils/shareUtils';
import { useCachedPdf } from '../utils/useCachedPdf';
import { PreviewTopBar, PreviewBottomBar } from './PreviewToolbar';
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
      <div className="min-h-screen bg-[var(--page-bg)] flex flex-col items-center justify-center p-6 text-[var(--text)]">
        <div className="flex items-center gap-3 mb-3">
          <img src="/logo.png" alt="Krishna Engineering" className="w-10 h-10 object-contain rounded-xl shadow-md bg-[var(--card-bg)] p-0.5" />
          <span className="font-bold text-lg text-[var(--text)]">Krishna Engineering</span>
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
          <span>Loading Delivery Challan...</span>
        </div>
      </div>
    );
  }

  if (error || !challan) {
    return (
      <div className="min-h-screen bg-[var(--page-bg)] p-6 flex items-center justify-center text-[var(--text)]">
        <div className="max-w-md w-full bg-[var(--card-bg)] rounded-2xl p-8 shadow-xl border border-[var(--border)] text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-rose-500 dark:text-rose-400 mx-auto" />
          <h2 className="text-xl font-bold text-[var(--text)]">Delivery Challan Not Found</h2>
          <p className="text-xs text-[var(--text-muted)]">{error || 'The requested challan does not exist or has been deleted.'}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/challans"
              className="px-4 py-2 rounded-xl bg-[var(--navbar-bg)] text-[var(--navbar-text)] text-xs font-bold hover:bg-gray-600 transition-colors"
            >
              Delivery Challan List
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl bg-[var(--hover)] text-[var(--text-muted)] text-xs font-bold border border-[var(--border)] hover:bg-[var(--border)] transition-colors"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const challanActions = [
    {
      key: 'edit',
      label: 'Edit',
      title: 'Edit Challan',
      icon: Pencil,
      variant: 'slate',
      onClick: () => navigate(`/challan/${id}/edit`)
    },
    {
      key: 'duplicate',
      label: 'Duplicate',
      title: 'Duplicate Delivery Challan',
      icon: Copy,
      variant: 'purple',
      onClick: () => navigate(`/challans/new?duplicateFrom=${challan.id}`, { state: { duplicateData: challan } })
    },
    ...(challan.status !== 'converted'
      ? [{
          key: 'convert',
          label: 'To Invoice',
          title: 'Convert to Invoice',
          icon: FileCheck,
          variant: 'indigo',
          onClick: handleConvertToInvoice
        }]
      : []),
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
          { label: 'Challans', title: 'Delivery Challans', to: '/challans', icon: ArrowLeft },
          { label: 'Dashboard', title: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
          { label: 'Invoices', title: 'Invoice History', to: '/invoices', icon: FileText }
        ]}
        backTo="/challans"
        backTitle="Back to Delivery Challans"
        docLabel="DELIVERY CHALLAN"
        docNumber={challan.challan_no}
        docIcon={Truck}
        actions={challanActions}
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

      {/* Main Printable Delivery Challan Document Container */}
      <main className="flex-1 w-full mx-auto p-2 sm:p-6 lg:p-8 print:p-0">
        <div className="w-full overflow-x-auto md:overflow-visible flex justify-center">
          <div ref={templateRef} className={`invoice-scale-wrapper ${isFullSize ? 'full-size' : ''}`}>
            <InvoiceTemplate data={challan} type="challan" />
          </div>
        </div>
      </main>

      {/* Sticky Bottom Action Bar (<900px) */}
      <PreviewBottomBar actions={challanActions} />

      {/* Email Share Modal */}
      <ShareEmailModal
        isOpen={!!shareEmailData}
        onClose={() => setShareEmailData(null)}
        shareData={shareEmailData}
      />
    </motion.div>
  );
}
