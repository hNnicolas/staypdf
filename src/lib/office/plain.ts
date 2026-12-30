import { strToU8, zipSync } from 'fflate';

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TYPES = 'application/vnd.openxmlformats-officedocument';

export const escape = (text: string) =>
  text
    // Characters XML refuses.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export function archive(parts: Record<string, string>, media: Record<string, Uint8Array> = {}): Uint8Array {
  const files = Object.entries(parts).map(([name, xml]) => [name, strToU8(XML + xml)]);
  return zipSync({ ...Object.fromEntries(files), ...media }, { level: 1 });
}

export function wrapper(main: string, type: string, others: Record<string, string> = {}): Record<string, string> {
  const overrides = Object.entries({ [main]: type, ...others })
    .map(([name, kind]) => `<Override PartName="/${name}" ContentType="${TYPES}.${kind}+xml"/>`)
    .join('');
  return {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>${overrides}</Types>`,
    '_rels/.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="${main}"/></Relationships>`,
  };
}

/** A plain text on A4 pages, in a font where columns stay aligned. */
export function textDocument(text: string): Uint8Array {
  const look =
    '<w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="20"/></w:rPr>';
  const lines = text.replace(/^\ufeff/, '').split(/\r\n|\r|\n/);
  const body = lines
    .map((line) => {
      const [first = '', ...rest] = line.split('\f');
      const run = (part: string) =>
        part
          .split('\t')
          .map((piece) => (piece ? `<w:t xml:space="preserve">${escape(piece)}</w:t>` : ''))
          .join('<w:tab/>');
      const pages = [run(first), ...rest.map((part) => `<w:br w:type="page"/>${run(part)}`)].join('');
      return `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/>${look}</w:pPr><w:r>${look}${pages}</w:r></w:p>`;
    })
    .join('');
  return archive({
    ...wrapper('word/document.xml', 'wordprocessingml.document.main'),
    'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  });
}

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\ufeff/, '').replace(/^sep=(.)\r?\n/i, '');
  const [start = ''] = clean.split(/\r?\n/, 1);
  const bare = start.replace(/"[^"]*"/g, '');
  const count = (mark: string) => bare.split(mark).length;
  const mark = [',', ';', '\t'].reduce((best, next) => (count(next) > count(best) ? next : best));

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    rows.push(row);
    row = [];
    cell = '';
  };
  for (let i = 0; i < clean.length; i++) {
    const letter = clean[i] ?? '';
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (clean[i + 1] === '"') cell += clean[i++];
      else quoted = false;
    } else if (letter === '"' && cell === '') quoted = true;
    else if (letter === mark) {
      row.push(cell);
      cell = '';
    } else if (letter === '\n') endRow();
    else if (letter !== '\r') cell += letter;
  }
  if (cell !== '' || row.length > 0) endRow();
  return rows;
}

function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter;
}

/** Every value is kept as it is written: a spreadsheet would change dates and leading zeros. */
export function sheetFromCsv(text: string): Uint8Array {
  const rows = parseCsv(text);
  const widths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, i) => (widths[i] = Math.min(50, Math.max(widths[i] ?? 8, cell.length + 2))));
  }
  const strings: string[] = [];
  const known = new Map<string, number>();
  const indexOf = (value: string) => {
    let index = known.get(value);
    if (index === undefined) {
      index = strings.push(`<si><t xml:space="preserve">${escape(value)}</t></si>`) - 1;
      known.set(value, index);
    }
    return index;
  };
  const data = rows
    .map((row, r) => {
      const cells = row.map((cell, c) => {
        const style = r === 0 ? 1 : /^[-+]?[\d\s.,]*\d\s*[%€$£]?$/.test(cell) ? 2 : 0;
        return cell === '' ? '' : `<c r="${columnName(c)}${r + 1}" s="${style}" t="s"><v>${indexOf(cell)}</v></c>`;
      });
      return `<row r="${r + 1}">${cells.join('')}</row>`;
    })
    .join('');
  const columns = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`);
  const wide = widths.reduce((sum, width) => sum + width, 0) > 90;
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  return archive({
    ...wrapper('xl/workbook.xml', 'spreadsheetml.sheet.main', {
      'xl/worksheets/sheet1.xml': 'spreadsheetml.worksheet',
      'xl/sharedStrings.xml': 'spreadsheetml.sharedStrings',
      'xl/styles.xml': 'spreadsheetml.styles',
    }),
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId3" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${OFFICE}"><sheets><sheet name="1" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/sharedStrings.xml': `<sst xmlns="${main}" count="${strings.length}" uniqueCount="${strings.length}">${strings.join('')}</sst>`,
    'xl/styles.xml': `<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf fontId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>${columns.length > 0 ? `<cols>${columns.join('')}</cols>` : ''}<sheetData>${data}</sheetData><pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${wide ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/></worksheet>`,
  });
}
