import * as pdfjsLib from 'pdfjs-dist';
import type { ExtractedPdfDocument } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const MAX_EXTRACTED_CHARS = 80000;

export async function extractDocumentText(file: File): Promise<ExtractedPdfDocument> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
    const rawText = (await file.text()).trim();
    if (!rawText) {
      throw new Error('The uploaded text file is empty.');
    }
    const truncated = rawText.length > MAX_EXTRACTED_CHARS;
    const text = truncated ? rawText.slice(0, MAX_EXTRACTED_CHARS) : rawText;
    const words = text.split(/\s+/).filter(Boolean).length;

    return {
      fileName: file.name,
      pageCount: 1,
      wordCount: words,
      charCount: text.length,
      text,
      truncated,
    };
  }

  if (!lowerName.endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Please upload a valid PDF (.pdf) or text (.txt) lecture notes file.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const strings = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter((s) => s.length > 0);
    const pageStr = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (pageStr) {
      pageTexts.push(`[Page ${pageNum}]\n${pageStr}`);
    }
  }

  const combined = pageTexts.join('\n\n').trim();
  if (!combined) {
    throw new Error(
      'No selectable text could be extracted from this PDF. It may be a scanned image-only PDF.'
    );
  }

  const truncated = combined.length > MAX_EXTRACTED_CHARS;
  const text = truncated ? combined.slice(0, MAX_EXTRACTED_CHARS) : combined;
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  return {
    fileName: file.name,
    pageCount: pdf.numPages,
    wordCount,
    charCount: text.length,
    text,
    truncated,
  };
}
