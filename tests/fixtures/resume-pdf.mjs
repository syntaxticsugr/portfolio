const encoder = new TextEncoder();

function pdfText(value) {
  return [...value]
    .map((character) => {
      const code = character.codePointAt(0);
      if (code > 127) return `\\${code.toString(8).padStart(3, '0')}`;
      return /[()\\]/.test(character) ? `\\${character}` : character;
    })
    .join('');
}

function text(value, size, x, y) {
  return `BT /F1 ${size} Tf ${x} ${y} Td (${pdfText(value)}) Tj ET`;
}

/** A deterministic two-page PDF with real text and a clickable link annotation. */
export function resumePdfFixture() {
  const firstPage = [
    text('Local PDF preview fixture', 24, 54, 780),
    text('Readable text and links are part of the document.', 14, 54, 744),
    text('Open example website', 12, 54, 710),
  ].join('\n');
  const secondPage = [
    text('Second résumé page', 24, 54, 780),
    text('Every page belongs to the website scroll.', 14, 54, 744),
    text('Last line of the second page', 12, 54, 54),
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R /Annots [8 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${encoder.encode(firstPage).length} >>\nstream\n${firstPage}\nendstream`,
    `<< /Length ${encoder.encode(secondPage).length} >>\nstream\n${secondPage}\nendstream`,
    '<< /Type /Annot /Subtype /Link /Rect [54 706 190 726] /Border [0 0 0] /A << /S /URI /URI (https://example.com/) >> >>',
  ];
  let document = '%PDF-1.7\n% Deterministic integration fixture\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(encoder.encode(document).length);
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = encoder.encode(document).length;
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1))
    document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return encoder.encode(document);
}
