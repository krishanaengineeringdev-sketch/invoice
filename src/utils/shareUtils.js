import { supabase } from '../lib/supabaseClient';
import { buildPdfFileName, triggerPdfDownload } from './pdfGenerator';

/**
 * Uploads a PDF Blob to Supabase Storage bucket ('shared-pdfs') at an unguessable UUID path.
 * Returns the public URL if successful, or null on failure/offline.
 */
export async function uploadPdfToStorage(pdfBlob, fileName) {
  if (!pdfBlob || !fileName) return null;

  try {
    const bucketName = 'shared-pdfs';
    const uuid = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const storagePath = `${uuid}/${fileName}`;

    const { error: uploadErr } = await supabase.storage
      .from(bucketName)
      .upload(storagePath, pdfBlob, {
        cacheControl: '3600',
        upsert: false,
        contentType: 'application/pdf'
      });

    if (uploadErr) {
      console.warn('Supabase shared-pdfs upload notice:', uploadErr.message);
      return null;
    }

    const { data } = supabase.storage
      .from(bucketName)
      .getPublicUrl(storagePath);

    return data?.publicUrl || null;
  } catch (err) {
    console.warn('PDF storage upload exception:', err);
    return null;
  }
}

/**
 * Formats an Indian phone number for wa.me links (91 + 10 digits).
 */
export function formatWhatsAppPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits.length >= 10 ? digits : '';
}

/**
 * Formats Delivery Challan total amount summary for sharing (WhatsApp / Email),
 * honoring custom total_amount_label and avoiding duplicate 'APPROX' prefix.
 */
export function formatChallanAmountSummary(challan = {}) {
  const rawVal = String(challan.total_amount_text || '').trim();
  if (!rawVal) {
    const itemCount = challan.delivery_challan_items?.length || 0;
    return `${itemCount} Item(s) (${challan.purpose || 'Job Work'})`;
  }
  if (/^approx/i.test(rawVal)) {
    return rawVal;
  }
  const label = (String(challan.total_amount_label || 'APPROXIMATE VALUE').trim() || 'APPROXIMATE VALUE').toUpperCase();
  return `${label}: ${rawVal}`;
}

/**
 * Generates formatted text summary message for sharing.
 */
export function buildShareMessage({
  type = 'Invoice',
  number = '',
  date = '',
  amount = 0,
  buyerName = '',
  pdfUrl = null,
  useCrLf = false
}) {
  const lower = String(type || 'Invoice').toLowerCase();
  const isChallan = lower.includes('challan');
  const isQuotation = lower.includes('quotation');
  const docTypeLabel = isChallan ? 'Delivery Challan' : (isQuotation ? 'Quotation' : 'Invoice');
  const greetingName = buyerName ? `Hello ${buyerName},` : 'Hello,';
  const nl = useCrLf ? '\r\n' : '\n';

  let amountText = '';
  if (typeof amount === 'string') {
    const trimmed = amount.trim();
    if (trimmed) {
      amountText = trimmed.startsWith('₹') || isChallan ? trimmed : `₹${trimmed}`;
    }
  } else {
    const formattedNum = parseFloat(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    amountText = `₹${formattedNum}`;
  }

  let message = amountText
    ? `${greetingName} please find ${docTypeLabel} ${number} dated ${date} for ${amountText}.`
    : `${greetingName} please find ${docTypeLabel} ${number} dated ${date}.`;

  if (pdfUrl) {
    message += `${nl}${nl}Download PDF: ${pdfUrl}`;
  }

  message += ` Thank you, Krishna Engineering`;
  return message;
}

/**
 * Primary + Fallback PDF Share Flow:
 * 1. If Web Share API supports file sharing (mobile Chrome / Safari), shares the actual PDF File directly.
 * 2. Otherwise (desktop browsers), uploads to Supabase Storage 'shared-pdfs' (unguessable UUID path),
 *    triggers a local PDF download, and opens WhatsApp or Gmail compose with the message + link.
 * 3. If upload fails/offline, downloads PDF and opens WhatsApp/Gmail with a toast to attach manually.
 */
export async function shareDocumentPdf({
  channel = 'whatsapp', // 'whatsapp' | 'email'
  pdfBlob,
  type = 'Invoice',
  number = '',
  date = '',
  amount = 0,
  buyerName = '',
  buyerPhone = '',
  buyerEmail = '',
  onToast,
  onError
}) {
  if (!pdfBlob) {
    onError?.('PDF is not ready yet. Please wait a moment.');
    return;
  }

  const fileName = buildPdfFileName(type, number);
  const messageText = buildShareMessage({ type, number, date, amount, buyerName });

  // 1. Primary flow: Web Share API with actual PDF File (works offline-safe on mobile)
  try {
    if (typeof File !== 'undefined' && navigator.canShare) {
      const file = new File([pdfBlob], fileName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: fileName,
            text: messageText
          });
          onToast?.(`Shared ${fileName}`);
          return;
        } catch (err) {
          if (err?.name === 'AbortError') {
            return; // User cancelled share sheet
          }
          if (err?.name !== 'NotAllowedError') {
            onError?.(err?.message || 'Failed to share PDF.');
            return;
          }
          // If NotAllowedError (e.g. Safari gesture timeout on async history share), fall through to fallback
          console.warn('navigator.share NotAllowedError, falling back to link/download:', err);
        }
      }
    }
  } catch (checkErr) {
    console.warn('Web Share API file check failed, using fallback:', checkErr);
  }

  // 2. Fallback flow (desktop browsers): upload to shared-pdfs + download PDF + open WhatsApp/Gmail
  const pdfUrl = await uploadPdfToStorage(pdfBlob, fileName);
  triggerPdfDownload(pdfBlob, fileName);

  const fallbackMessage = buildShareMessage({
    type,
    number,
    date,
    amount,
    buyerName,
    pdfUrl
  });

  if (channel === 'whatsapp') {
    const waPhone = formatWhatsAppPhone(buyerPhone);
    const whatsappUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(fallbackMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(fallbackMessage)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  } else {
    const lower = String(type || 'Invoice').toLowerCase();
    const docLabel = lower.includes('challan')
      ? 'Delivery Challan'
      : lower.includes('quotation')
      ? 'Quotation'
      : 'Tax Invoice';
    const subject = `${docLabel} ${number} from Krishna Engineering`;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      (buyerEmail || '').trim()
    )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(fallbackMessage)}`;
    window.open(gmailUrl, '_blank', 'noopener,noreferrer');
  }

  if (pdfUrl) {
    onToast?.('PDF downloaded and link added to the message');
  } else {
    onToast?.('PDF downloaded — upload failed, please attach the file manually');
  }
}

// Legacy exports kept for compatibility if referenced elsewhere
export function shareViaWhatsApp({ type = 'Invoice', number = '', date = '', amount = 0, buyerName = '', buyerPhone = '', pdfUrl = null }) {
  const text = buildShareMessage({ type, number, date, amount, buyerName, pdfUrl });
  const waPhone = formatWhatsAppPhone(buyerPhone);
  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
}

export function getEmailShareDetails({ type = 'Invoice', number = '', date = '', amount = 0, buyerName = '', buyerEmail = '', pdfUrl = null }) {
  const docTypeLabel = String(type).toLowerCase().includes('quotation') ? 'Quotation / Estimate' : 'Tax Invoice';
  const subject = `${docTypeLabel} ${number} from Krishna Engineering`;
  const body = buildShareMessage({ type, number, date, amount, buyerName, pdfUrl, useCrLf: true });
  const recipient = buyerEmail ? buyerEmail.trim() : '';
  const mailtoUrl = `mailto:${recipient ? encodeURIComponent(recipient) : ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, recipient, mailtoUrl };
}

export function shareViaEmail(params) {
  const { mailtoUrl } = getEmailShareDetails(params);
  try {
    window.location.href = mailtoUrl;
  } catch {
    // ignore
  }
}
