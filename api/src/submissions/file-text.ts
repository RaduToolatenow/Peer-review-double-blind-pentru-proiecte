import { strFromU8 } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { detectFileType } from './file-type';
import { newBudget, UnzipBudget, unzipLimited } from './unzip-limited';

/** Where a piece of text is: a PDF page, a file in a ZIP, or nothing for a whole document (D-038). */
export type TextPlace = {
  page?: number;
  file?: string;
};

export interface TextPart extends TextPlace {
  text: string;
}

/** How far a PDF is read: pages per PDF, and milliseconds for all the PDFs of one upload. */
export interface PdfLimits {
  pages: number;
  ms: number;
}

export const PDF_LIMITS: PdfLimits = { pages: 200, ms: 10_000 };

/** The parts of a DOCX, PPTX, ODT or ODP that hold its text: body, headers, footers and footnotes; slides and notes. */
const DOCUMENT_TEXT = [
  /^word\/(document|footnotes|header\d*|footer\d*)\.xml$/,
  /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/,
  /^(content|styles)\.xml$/,
];

/** Tags that end a paragraph or stand for a space, a tab or a line break: they keep words apart. */
const BREAKS = /<\/?[\w-]+:(p|h|br|cr|tab|s|line-break)\b[^>]*>/g;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** The text inside XML, without tags. */
export function xmlText(xml: string): string {
  return xml
    .replace(BREAKS, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entity, code: string) => {
      if (code[0] === '#') {
        const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
      }
      return ENTITIES[code] ?? entity;
    });
}

/**
 * The text of a cleaned file (D-038): an Office or OpenDocument file as one part, a PDF page by
 * page, a ZIP file by file. Only text is read, never images. A PDF stops silently past its limits
 * or at a parse error; anything else unreadable gives no text.
 */
export async function fileText(file: Buffer, limits: PdfLimits = PDF_LIMITS): Promise<TextPart[]> {
  const deadline = Date.now() + limits.ms;
  try {
    return await partsOf(file, newBudget(), { pages: limits.pages, deadline }, true);
  } catch {
    return [];
  }
}

interface PdfBudget {
  pages: number;
  deadline: number;
}

async function partsOf(file: Buffer, budget: UnzipBudget, pdf: PdfBudget, top: boolean): Promise<TextPart[]> {
  switch (detectFileType(file)) {
    case 'pdf':
      return pdfText(file, pdf);
    case 'docx':
    case 'pptx':
    case 'odt':
    case 'odp':
      return [{ text: documentText(file, budget) }];
    case 'zip':
      // A ZIP inside the ZIP is not read, as it is not cleaned (D-032).
      return top ? zipText(file, budget, pdf) : [];
    default:
      return [];
  }
}

function documentText(file: Buffer, budget: UnzipBudget): string {
  const parts = unzipLimited(file, budget, (entry) => DOCUMENT_TEXT.some((pattern) => pattern.test(entry.name)));
  return Object.values(parts)
    .map((content) => xmlText(strFromU8(content)))
    .join(' ');
}

async function zipText(file: Buffer, budget: UnzipBudget, pdf: PdfBudget): Promise<TextPart[]> {
  const parts: TextPart[] = [];
  for (const [path, content] of Object.entries(unzipLimited(file, budget))) {
    const buffer = Buffer.from(content);
    try {
      const inner = detectFileType(buffer);
      if (inner && inner !== 'zip') {
        const text = (await partsOf(buffer, budget, pdf, false)).map((part) => part.text).join(' ');
        parts.push({ file: path, text });
      } else if (isText(buffer)) {
        parts.push({ file: path, text: buffer.toString('utf8') });
      }
    } catch {
      // A document inside that cannot be read is skipped, like a binary file.
    }
  }
  return parts;
}

/** Plain text, such as code, README or JSON: no NUL byte in its first 8 KB. Images and binaries have some. */
function isText(file: Buffer): boolean {
  return file.length > 0 && !file.subarray(0, 8192).includes(0);
}

/** Reads a PDF page by page until its page limit or the upload's deadline; stops silently at either, or at an error. */
async function pdfText(file: Buffer, budget: PdfBudget): Promise<TextPart[]> {
  const parts: TextPart[] = [];
  // No worker: the parsing runs in this process. No system fonts or files fetched.
  const task = getDocument({
    data: new Uint8Array(file),
    verbosity: 0,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    stopAtErrors: true,
  });
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('PDF time limit')), Math.max(0, budget.deadline - Date.now()));
  });
  try {
    const pdf = await Promise.race([task.promise, timeout]);
    const last = Math.min(pdf.numPages, budget.pages);
    for (let n = 1; n <= last; n += 1) {
      const page = await Promise.race([pdf.getPage(n), timeout]);
      const content = await Promise.race([page.getTextContent(), timeout]);
      const text = content.items.map((item) => ('str' in item ? item.str + (item.hasEOL ? ' ' : '') : '')).join('');
      parts.push({ page: n, text });
    }
  } catch {
    // Past the time limit or unreadable: the pages read so far still count.
  } finally {
    clearTimeout(timer);
    await task.destroy().catch(() => undefined);
  }
  return parts;
}
