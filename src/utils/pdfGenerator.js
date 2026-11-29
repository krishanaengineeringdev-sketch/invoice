import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

/**
 * Builds a sanitized PDF filename: e.g. Invoice_41_2026-27.pdf
 * Replaces /, (, ) and spaces with underscores.
 */
export function buildPdfFileName(type = 'Invoice', number = '') {
  const lower = String(type || 'invoice').toLowerCase();
  const prefix = lower.includes('challan')
    ? 'Challan'
    : lower.includes('quotation')
    ? 'Quotation'
    : 'Invoice';

  const sanitizedNumber = String(number || 'Document')
    .trim()
    .replace(/[\/()\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  return `${prefix}_${sanitizedNumber || 'Document'}.pdf`;
}

/**
 * Generates a single-page A4 PDF Blob from a rendered `.invoice` DOM element.
 */
export async function generatePdfBlobFromElement(element) {
  if (!element) {
    throw new Error('Document preview element not ready for PDF generation.');
  }

  // Wait for fonts if supported
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    onclone: (clonedDoc) => {
      // Reset any responsive mobile scaling transforms on the cloned tree so A4 dimensions are exact
      const wrappers = clonedDoc.querySelectorAll('.invoice-scale-wrapper');
      wrappers.forEach((w) => {
        w.style.transform = 'none';
        w.style.width = '210mm';
        w.style.margin = '0';
      });
      const invoices = clonedDoc.querySelectorAll('.invoice');
      invoices.forEach((inv) => {
        inv.style.boxShadow = 'none';
        inv.style.margin = '0';
      });
    }
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.95);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true
  });

  const pageWidth = 210;
  const pageHeight = 297;

  // Fit image onto a single A4 page preserving aspect ratio
  const imgAspect = canvas.width / canvas.height;
  let renderWidth = pageWidth;
  let renderHeight = pageWidth / imgAspect;

  if (renderHeight > pageHeight) {
    renderHeight = pageHeight;
    renderWidth = pageHeight * imgAspect;
  }

  const xOffset = (pageWidth - renderWidth) / 2;
  pdf.addImage(imgData, 'JPEG', xOffset, 0, renderWidth, renderHeight, undefined, 'FAST');

  return pdf.output('blob');
}

/**
 * Triggers a normal browser download for a PDF Blob.
 */
export function triggerPdfDownload(pdfBlob, fileName) {
  if (!pdfBlob) return;
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'document.pdf';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
