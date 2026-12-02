import { strToU8, zipSync } from 'fflate';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { findNamesInFile, namesIn, surnamesOf } from '../src/submissions/find-names';

const SURNAMES = ['Popescu'];

function zip(files: Record<string, string | Uint8Array>): Buffer {
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([path, c]) => [path, typeof c === 'string' ? strToU8(c) : c]))));
}

/** A PDF with one line of text on each page. */
async function pdf(pages: string[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pages) {
    doc.addPage().drawText(text, { x: 50, y: 700, font, size: 12 });
  }
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}

describe('surnames from the team members’ emails (D-038)', () => {
  it('takes the part after the first dot, letters only, at least 3 letters, and skips an email without a dot', () => {
    expect(
      surnamesOf(['ion.popescu@ulbsibiu.ro', 'maria.ionescu2@ulbsibiu.ro', 'student@test.example', 'ana.li@ulbsibiu.ro', 'dan.popescu@ulbsibiu.ro']),
    ).toEqual(['Popescu', 'Ionescu']);
  });
});

describe('a surname as a whole word, ignoring case and diacritics (D-038)', () => {
  it('matches whatever the case and the Romanian diacritics, comma or cedilla', () => {
    expect(namesIn('Realizat de ION POPESCU', ['Popescu'])).toEqual(['Popescu']);
    expect(namesIn('Autor: Ana Ștefănescu', ['Stefanescu'])).toEqual(['Stefanescu']);
    expect(namesIn('Autor: Ana Ştefănescu', ['Stefanescu'])).toEqual(['Stefanescu']);
    expect(namesIn('const autor = "popescu_ion";', ['Popescu'])).toEqual(['Popescu']);
  });

  it('does not match inside a longer word', () => {
    expect(namesIn('Popesculeanu și Andreipopescu', ['Popescu'])).toEqual([]);
    expect(namesIn('Un popor întreg', ['Pop'])).toEqual([]);
  });
});

describe('names in a submitted file (D-038)', () => {
  it('finds a surname in a DOCX body, header, footer or footnote, for the whole document', async () => {
    for (const part of ['word/document.xml', 'word/header1.xml', 'word/footer2.xml', 'word/footnotes.xml']) {
      const file = zip({
        '[Content_Types].xml': '<Types/>',
        'word/document.xml': '<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Introducere</w:t></w:r></w:p></w:body></w:document>',
        [part]: '<w:hdr xmlns:w="w"><w:p><w:r><w:t>Echipa: Ion Pop</w:t></w:r><w:r><w:t>escu</w:t></w:r></w:p></w:hdr>',
      });
      expect(await findNamesInFile(file, SURNAMES)).toEqual([{ surname: 'Popescu' }]);
    }
  });

  it('keeps two paragraphs apart, so words from different paragraphs never join', async () => {
    const file = zip({
      '[Content_Types].xml': '<Types/>',
      'word/document.xml': '<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Pop</w:t></w:r></w:p><w:p><w:r><w:t>escu</w:t></w:r></w:p></w:body></w:document>',
    });
    expect(await findNamesInFile(file, SURNAMES)).toEqual([]);
  });

  it('finds a surname in a PPTX slide or its notes', async () => {
    for (const part of ['ppt/slides/slide3.xml', 'ppt/notesSlides/notesSlide1.xml']) {
      const file = zip({
        '[Content_Types].xml': '<Types/>',
        'ppt/presentation.xml': '<p:presentation xmlns:p="p"/>',
        'ppt/slides/slide1.xml': '<p:sld xmlns:p="p" xmlns:a="a"><a:p><a:r><a:t>Titlu</a:t></a:r></a:p></p:sld>',
        [part]: '<p:sld xmlns:p="p" xmlns:a="a"><a:p><a:r><a:t>Prezentat de Popescu</a:t></a:r></a:p></p:sld>',
      });
      expect(await findNamesInFile(file, SURNAMES)).toEqual([{ surname: 'Popescu' }]);
    }
  });

  it('finds a surname in an ODT content or styles, and an ODP', async () => {
    for (const kind of ['text', 'presentation']) {
      for (const part of ['content.xml', 'styles.xml']) {
        const file = zip({
          mimetype: `application/vnd.oasis.opendocument.${kind}`,
          'content.xml': '<office:document-content xmlns:office="o" xmlns:text="t"><text:p>Cuprins</text:p></office:document-content>',
          [part]: '<office:document-styles xmlns:office="o" xmlns:text="t"><text:p>Ion&#160;Popescu &amp; colegii</text:p></office:document-styles>',
        });
        expect(await findNamesInFile(file, SURNAMES)).toEqual([{ surname: 'Popescu' }]);
      }
    }
  });

  it('says on which page of a PDF the surname is', async () => {
    const file = await pdf(['Proiect de echipa', 'Realizat de Ion Popescu', 'Concluzii']);
    expect(await findNamesInFile(file, SURNAMES)).toEqual([{ surname: 'Popescu', page: 2 }]);
  });

  it('stops silently past the page limit, and on a PDF it cannot read', async () => {
    const file = await pdf(['Unu', 'Doi', 'Popescu']);
    expect(await findNamesInFile(file, SURNAMES, { pages: 2, ms: 10_000 })).toEqual([]);
    expect(await findNamesInFile(Buffer.from('%PDF-1.7 nu e un pdf'), SURNAMES)).toEqual([]);
  });

  it('says which file of a ZIP holds the surname: a README, code or a document inside', async () => {
    const docx = zip({
      '[Content_Types].xml': '<Types/>',
      'word/document.xml': '<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Autor: Popescu</w:t></w:r></w:p></w:body></w:document>',
    });
    const file = zip({
      'proiect/README.md': '# Proiect\n\nFăcut de Ion Popescu.\n',
      'proiect/src/app.ts': '// autor: popescu\nexport const x = 1;\n',
      'proiect/src/index.ts': 'console.log("fara nume");\n',
      'proiect/docs/raport.docx': docx,
      'proiect/logo.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, ...strToU8('Popescu')]),
    });
    const found = await findNamesInFile(file, SURNAMES);
    expect(found).toEqual(
      expect.arrayContaining([
        { surname: 'Popescu', file: 'proiect/README.md' },
        { surname: 'Popescu', file: 'proiect/src/app.ts' },
        { surname: 'Popescu', file: 'proiect/docs/raport.docx' },
      ]),
    );
    expect(found).toHaveLength(3);
  });

  it('finds nothing when no surname is given or none is written', async () => {
    const file = zip({ 'README.md': 'Ion Popescu' });
    expect(await findNamesInFile(file, [])).toEqual([]);
    expect(await findNamesInFile(file, ['Ionescu'])).toEqual([]);
  });
});
