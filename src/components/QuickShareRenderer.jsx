import React, { useEffect, useRef } from 'react';
import InvoiceTemplate from './InvoiceTemplate';
import { generatePdfBlobFromElement } from '../utils/pdfGenerator';
import { shareDocumentPdf } from '../utils/shareUtils';

/**
 * Off-screen renderer used by History list pages to generate a single-page A4 PDF
 * when the user clicks a quick-share (WhatsApp / Email) icon on a row.
 */
export default function QuickShareRenderer({ shareRequest, onDone }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!shareRequest) return;
    let cancelled = false;

    const run = async () => {
      try {
        await new Promise((r) => setTimeout(r, 180));
        if (cancelled) return;
        const target = containerRef.current?.querySelector('.invoice') || containerRef.current;
        const pdfBlob = await generatePdfBlobFromElement(target);
        if (cancelled) return;

        await shareDocumentPdf({
          channel: shareRequest.channel,
          pdfBlob,
          type: shareRequest.shareType,
          number: shareRequest.number,
          date: shareRequest.date,
          amount: shareRequest.amount,
          buyerName: shareRequest.buyerName,
          buyerPhone: shareRequest.buyerPhone,
          buyerEmail: shareRequest.buyerEmail,
          onToast: shareRequest.onToast,
          onError: shareRequest.onError
        });
      } catch (err) {
        if (!cancelled) {
          shareRequest.onError?.(err?.message || 'Failed to generate PDF for sharing.');
        }
      } finally {
        if (!cancelled) {
          onDone?.();
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [shareRequest, onDone]);

  if (!shareRequest) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: '-10000px',
        top: 0,
        width: '210mm',
        background: '#ffffff',
        pointerEvents: 'none',
        zIndex: -1
      }}
    >
      <div ref={containerRef}>
        <InvoiceTemplate data={shareRequest.docData} type={shareRequest.templateType} />
      </div>
    </div>
  );
}
