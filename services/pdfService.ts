
import * as pdfjsLib from 'pdfjs-dist';

// Set up the worker for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://esm.sh/pdfjs-dist@4.0.379/build/pdf.worker.mjs`;

export async function createPdfSearchIndex(file: File): Promise<Map<string, number>> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pageToTextMap = new Map<string, number>();

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const strings = textContent.items.map((item: any) => item.str).join(' ');
    
    // We look for patterns ending with _1 or as specified by user
    // This pre-indexes the PDF for faster lookup
    const orderMatches = strings.match(/\d+(_1)/g);
    if (orderMatches) {
      orderMatches.forEach(orderId => {
        if (!pageToTextMap.has(orderId)) {
          pageToTextMap.set(orderId, i);
        }
      });
    }
  }

  return pageToTextMap;
}

export async function searchInPdf(file: File, orderId: string): Promise<number | null> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const strings = textContent.items.map((item: any) => item.str).join(' ');
    
    if (strings.includes(orderId)) {
      return i;
    }
  }
  return null;
}
