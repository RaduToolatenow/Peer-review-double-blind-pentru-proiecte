import { fileText, PDF_LIMITS, PdfLimits, TextPart, TextPlace } from './file-text';

/** A member's surname found in a submitted file, and where: `page` in a PDF, `file` in a ZIP, neither for a whole document (D-038). */
export type NameMatch = TextPlace & {
  surname: string;
};

/** Letters only, lower case, without diacritics: ș and ş, ț and ţ, ă, â, î all lose their marks. */
function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The surnames of a team, from emails written `firstname.lastname@...` (D-038): the letters right
 * after the first dot, at least 3. An email without that form gives none. First letter upper case, for the warning.
 */
export function surnamesOf(emails: string[]): string[] {
  const found = new Map<string, string>();
  for (const email of emails) {
    const local = email.split('@')[0];
    const dot = local.indexOf('.');
    const letters = dot < 0 ? null : /^\p{L}+/u.exec(local.slice(dot + 1));
    if (letters && [...letters[0]].length >= 3) {
      const surname = letters[0][0].toUpperCase() + letters[0].slice(1).toLowerCase();
      found.set(plain(surname), found.get(plain(surname)) ?? surname);
    }
  }
  return [...found.values()];
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The surnames written in a text as whole words, ignoring case and diacritics. */
export function namesIn(text: string, surnames: string[]): string[] {
  const words = plain(text);
  return surnames.filter((surname) => new RegExp(`(?<!\\p{L})${escape(plain(surname))}(?!\\p{L})`, 'u').test(words));
}

/** Every surname found in each part of a file's text, with its place. */
export function findNames(parts: TextPart[], surnames: string[]): NameMatch[] {
  return parts.flatMap(({ text, ...place }) => namesIn(text, surnames).map((surname) => ({ surname, ...place })));
}

/** Reads a cleaned file's text and looks for the surnames in it; never throws (D-038). */
export async function findNamesInFile(file: Buffer, surnames: string[], limits: PdfLimits = PDF_LIMITS): Promise<NameMatch[]> {
  if (surnames.length === 0) {
    return [];
  }
  return findNames(await fileText(file, limits), surnames);
}
