import { useState, useEffect } from 'react';
import { generatePdfBlobFromElement } from './pdfGenerator';

/**
 * Pre-generates and caches a single-page A4 PDF Blob from the rendered document template.
 * Regenerates automatically whenever any dependency in `deps` changes.
 */
export function useCachedPdf(templateRef, deps = []) {
  const [pdfBlob, setPdfBlob] = useState(null);
  const [isPreparingPdf, setIsPreparingPdf] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPdfBlob(null);

    const isReady = deps.length > 0 && Boolean(deps[0]);
    if (!isReady) {
      setIsPreparingPdf(false);
      return undefined;
    }

    setIsPreparingPdf(true);
    const timer = setTimeout(async () => {
      try {
        const container = templateRef.current;
        const targetEl = container?.querySelector?.('.invoice') || container;
        if (!targetEl || cancelled) {
          if (!cancelled) setIsPreparingPdf(false);
          return;
        }
        const blob = await generatePdfBlobFromElement(targetEl);
        if (!cancelled) {
          setPdfBlob(blob);
        }
      } catch (err) {
        console.warn('Pre-generating PDF notice:', err);
      } finally {
        if (!cancelled) {
          setIsPreparingPdf(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { pdfBlob, isPreparingPdf };
}
