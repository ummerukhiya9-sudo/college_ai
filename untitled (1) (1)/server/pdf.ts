import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { UPLOADS_DIR } from './db.ts';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface ExtractionResult {
  pages: ExtractedPage[];
  pageCount: number;
  fileHash: string;
}

export const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md']);
export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sanitizeFilename(originalName: string): string {
  const base = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'document.pdf';
}

export function resolveSafeUploadPath(filename: string): string {
  const safeName = `${Date.now()}_${sanitizeFilename(filename)}`;
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  const baseWithSep = UPLOADS_DIR.endsWith(path.sep) ? UPLOADS_DIR : UPLOADS_DIR + path.sep;
  if (!resolved.startsWith(baseWithSep)) {
    throw new Error('Invalid file storage path.');
  }
  return resolved;
}

export function validateUploadedFile(
  originalName: string,
  mimeType: string,
  buffer: Buffer
): { valid: true; ext: string } | { valid: false; error: string } {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'File exceeds the 15 MB institutional upload limit.' };
  }
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: 'Unsupported file type. Upload a PDF, TXT, or MD document.' };
  }
  if (ext === '.pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return {
        valid: false,
        error: 'Invalid PDF signature. File header does not match PDF specification.',
      };
    }
    if (
      mimeType &&
      mimeType !== 'application/pdf' &&
      mimeType !== 'application/octet-stream' &&
      !mimeType.includes('pdf')
    ) {
      return { valid: false, error: 'MIME type does not match a valid PDF document.' };
    }
  }
  return { valid: true, ext };
}

export async function extractPagesFromBuffer(buffer: Buffer, ext: string): Promise<ExtractionResult> {
  const fileHash = computeSha256(buffer);

  if (ext === '.pdf') {
    const loadingTask = getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });

    const pdf = await loadingTask.promise;
    const pages: ExtractedPage[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const items = textContent.items as Array<{ str?: string; hasEOL?: boolean }>;
      let pageText = '';
      for (const item of items) {
        if (typeof item.str === 'string') {
          pageText += item.str;
          pageText += item.hasEOL ? '\n' : ' ';
        }
      }
      const cleaned = pageText
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      pages.push({ pageNumber: pageNum, text: cleaned });
    }

    const totalChars = pages.reduce((acc, p) => acc + p.text.length, 0);
    if (totalChars < 20) {
      throw new Error(
        'No extractable text found in PDF. Scanned image-only PDFs require OCR text layers.'
      );
    }

    return { pages, pageCount: pdf.numPages, fileHash };
  }

  // Plain text / Markdown handling
  const raw = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
  if (raw.length < 20) {
    throw new Error('Uploaded document contains insufficient readable text.');
  }

  const formFeedParts = raw.includes('\f') ? raw.split('\f') : [raw];
  const pages: ExtractedPage[] = [];
  let pageCounter = 1;

  for (const part of formFeedParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.length <= 2600) {
      pages.push({ pageNumber: pageCounter++, text: trimmed });
    } else {
      const paragraphs = trimmed.split(/\n{2,}/);
      let current = '';
      for (const para of paragraphs) {
        if (current.length + para.length > 2200 && current.length > 0) {
          pages.push({ pageNumber: pageCounter++, text: current.trim() });
          current = para;
        } else {
          current = current ? `${current}\n\n${para}` : para;
        }
      }
      if (current.trim()) {
        pages.push({ pageNumber: pageCounter++, text: current.trim() });
      }
    }
  }

  return { pages, pageCount: pages.length, fileHash };
}

export function saveBufferToDisk(buffer: Buffer, targetPath: string) {
  fs.writeFileSync(targetPath, buffer);
}
