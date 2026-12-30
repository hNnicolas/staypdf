import { archive, escape, wrapper } from './plain';

const MAIN = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** Text width of an A4 page with 2 cm margins, in twentieths of a point. */
const WIDTH = 9638;
const EMU_PER_PIXEL = 9525;
const MAX_IMAGE = { width: 640, height: 900 };

const IGNORED =
  'script,style,template,noscript,head,svg,math,iframe,object,embed,video,audio,canvas,select,button,[hidden]';
const BLOCKS =
  /^(address|article|aside|blockquote|body|center|dd|details|dialog|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|legend|li|main|menu|nav|ol|p|pre|section|summary|table|ul)$/;

export interface WebDocument {
  bytes: Uint8Array;
  /** Pictures that are on the internet, or that could not be read. */
  skipped: number;
}

interface Look {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  mono?: boolean;
  vertical?: 'superscript' | 'subscript';
  link?: string;
  /** Spaces and line breaks are kept. */
  exact?: boolean;
}

interface Block {
  style?: string;
  indent: number;
  quote?: boolean;
  align?: string;
  rtl?: boolean;
}

interface Picture {
  path: string;
  bytes: Uint8Array;
  width: number;
  height: number;
}

function lookOf(element: Element, look: Look): Look {
  switch (element.localName) {
    case 'b':
    case 'strong':
    case 'dt':
    case 'th':
      return { ...look, bold: true };
    case 'i':
    case 'em':
    case 'cite':
    case 'var':
      return { ...look, italic: true };
    case 'u':
    case 'ins':
      return { ...look, underline: true };
    case 's':
    case 'del':
    case 'strike':
      return { ...look, strike: true };
    case 'code':
    case 'kbd':
    case 'samp':
    case 'tt':
      return { ...look, mono: true };
    case 'pre':
      return { ...look, mono: true, exact: true };
    case 'sup':
      return { ...look, vertical: 'superscript' };
    case 'sub':
      return { ...look, vertical: 'subscript' };
    case 'a': {
      const link = element.getAttribute('href') ?? '';
      return /^(https?:|mailto:)/i.test(link) ? { ...look, link } : look;
    }
    default:
      return look;
  }
}

function runLook(look: Look): string {
  const parts = [
    look.mono && '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>',
    look.bold && '<w:b/>',
    look.italic && '<w:i/>',
    look.strike && '<w:strike/>',
    look.link && '<w:color w:val="1D4ED8"/>',
    look.mono && '<w:sz w:val="19"/>',
    (look.underline || look.link) && '<w:u w:val="single"/>',
    look.vertical && `<w:vertAlign w:val="${look.vertical}"/>`,
  ].filter(Boolean);
  return parts.length > 0 ? `<w:rPr>${parts.join('')}</w:rPr>` : '';
}

/** Reads the pictures stored inside the page. Nothing is fetched. */
async function readPictures(page: Document): Promise<{ pictures: Map<Element, Picture>; skipped: number }> {
  const pictures = new Map<Element, Picture>();
  let skipped = 0;
  for (const image of page.querySelectorAll('img')) {
    const [, type, data] = /^data:image\/(png|jpe?g);base64,(.+)$/is.exec(image.getAttribute('src') ?? '') ?? [];
    try {
      if (!type || !data) throw new Error('not_inside');
      const bytes = Uint8Array.from(atob(data.replace(/\s/g, '')), (letter) => letter.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const width = Number(image.getAttribute('width')) || bitmap.width;
      const height = (width * bitmap.height) / bitmap.width;
      const scale = Math.min(1, MAX_IMAGE.width / width, MAX_IMAGE.height / height);
      bitmap.close();
      const path = `media/image${pictures.size + 1}.${type.toLowerCase() === 'png' ? 'png' : 'jpeg'}`;
      pictures.set(image, { path, bytes, width: width * scale, height: height * scale });
    } catch {
      skipped++;
    }
  }
  return { pictures, skipped };
}

class Writer {
  readonly links: string[] = [];
  private readonly out: string[] = [];
  private runs = '';
  /** Nothing or a space was just written: another space would be too many. */
  private spaced = true;
  private marker = '';
  private inTable = false;

  constructor(private readonly pictures: Map<Element, Picture>) {}

  write(root: Element): string {
    const direction = root.closest('[dir]')?.getAttribute('dir')?.toLowerCase();
    this.children(root, {}, { indent: 0, rtl: direction === 'rtl' });
    return this.out.join('');
  }

  private flush({ style, indent, quote, align, rtl }: Block) {
    if (this.runs === '') return;
    const hanging = this.marker !== '';
    const look = [
      style && `<w:pStyle w:val="${style}"/>`,
      quote && '<w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="AAAAAA"/></w:pBdr>',
      hanging && `<w:tabs><w:tab w:val="left" w:pos="${indent}"/></w:tabs>`,
      rtl && '<w:bidi/>',
      (hanging || this.inTable) && `<w:spacing w:before="0" w:after="${this.inTable ? 0 : 60}"/>`,
      indent > 0 && `<w:ind w:left="${indent}"${hanging ? ' w:hanging="360"' : ''}/>`,
      align && `<w:jc w:val="${align}"/>`,
    ].filter(Boolean);
    const start = hanging ? `<w:r><w:t>${escape(this.marker)}</w:t><w:tab/></w:r>` : '';
    this.out.push(`<w:p><w:pPr>${look.join('')}</w:pPr>${start}${this.runs}</w:p>`);
    this.runs = '';
    this.marker = '';
    this.spaced = true;
  }

  private text(value: string, look: Look) {
    let text = value;
    if (!look.exact) {
      text = text.replace(/[ \t\n\r\f]+/g, ' ');
      if (this.spaced) text = text.replace(/^ /, '');
      if (text === '') return;
      this.spaced = text.endsWith(' ');
    }
    const pieces = text
      .split(/(\n|\t)/)
      .map((piece) =>
        piece === '\n'
          ? '<w:br/>'
          : piece === '\t'
            ? '<w:tab/>'
            : piece && `<w:t xml:space="preserve">${escape(piece)}</w:t>`,
      );
    const run = `<w:r>${runLook(look)}${pieces.join('')}</w:r>`;
    this.runs += look.link ? `<w:hyperlink r:id="link${this.links.push(look.link)}">${run}</w:hyperlink>` : run;
  }

  private picture(element: Element, look: Look) {
    const found = this.pictures.get(element);
    if (!found) {
      const words = element.getAttribute('alt')?.trim();
      if (words) this.text(`[${words}]`, { ...look, italic: true });
      return;
    }
    const id = [...this.pictures.keys()].indexOf(element) + 1;
    const size = `cx="${Math.round(found.width * EMU_PER_PIXEL)}" cy="${Math.round(found.height * EMU_PER_PIXEL)}"`;
    const words = escape(element.getAttribute('alt') ?? '').replace(/"/g, '&quot;');
    this.runs += `<w:r><w:drawing><wp:inline><wp:extent ${size}/><wp:docPr id="${id}" name="${id}" descr="${words}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="image${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    this.spaced = false;
  }

  private children(parent: Element, look: Look, block: Block) {
    for (const node of parent.childNodes) {
      if (node.nodeType === 3) this.text(node.nodeValue ?? '', look);
      else if (node.nodeType === 1) this.element(node as Element, look, block);
    }
  }

  private element(element: Element, look: Look, block: Block) {
    const name = element.localName;
    if (element.matches(IGNORED)) return;
    if (name === 'br') {
      this.runs += '<w:r><w:br/></w:r>';
      this.spaced = true;
      return;
    }
    if (name === 'img') return this.picture(element, look);
    if (name === 'input') {
      if (element.getAttribute('type') === 'checkbox')
        this.text(element.hasAttribute('checked') ? '[x] ' : '[  ] ', look);
      return;
    }
    const inner = lookOf(element, look);
    if (!BLOCKS.test(name)) return this.children(element, inner, block);

    this.flush(block);
    if (name === 'hr') {
      this.out.push(
        '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="AAAAAA"/></w:pBdr></w:pPr></w:p>',
      );
      return;
    }
    if (name === 'table' && !this.inTable) return this.table(element, inner);
    const next = this.blockOf(element, block);
    if (name === 'pre' && element.textContent) {
      this.text(element.textContent.replace(/^\n|\n$/g, ''), inner);
    } else {
      this.children(element, inner, next);
    }
    this.flush(next);
    // An empty item must not give its number to the next one.
    if (name === 'li') this.marker = '';
  }

  private blockOf(element: Element, block: Block): Block {
    const name = element.localName;
    const wanted =
      /text-align:\s*(\w+)/i.exec(element.getAttribute('data-style') ?? '')?.[1] || element.getAttribute('align') || '';
    const align = ({ center: 'center', right: 'right', justify: 'both' } as Record<string, string>)[wanted];
    const direction = element.getAttribute('dir')?.toLowerCase();
    const next = { ...block, align: align ?? block.align, rtl: direction ? direction === 'rtl' : block.rtl };
    if (/^h[1-6]$/.test(name)) return { ...next, style: `Heading${name[1]}` };
    if (name === 'blockquote') return { ...next, indent: block.indent + 360, quote: true };
    if (name === 'dd') return { ...next, indent: block.indent + 360 };
    if (name !== 'li') return next;
    const list = element.parentElement;
    if (list?.localName === 'ol') {
      const items = [...list.children].filter((item) => item.localName === 'li');
      this.marker = `${(Number(list.getAttribute('start')) || 1) + items.indexOf(element)}.`;
    } else {
      this.marker = '•';
    }
    return { ...next, indent: block.indent + 360 };
  }

  private table(table: Element, look: Look) {
    const rows = [...table.querySelectorAll('tr')].filter((row) => row.closest('table') === table);
    const caption = [...table.children].find((child) => child.localName === 'caption');
    if (caption) {
      this.children(caption, { ...look, bold: true }, { indent: 0 });
      this.flush({ indent: 0 });
    }
    // Cells that still cover the rows below, by column.
    const covering: { rows: number; span: number }[] = [];
    const weights: number[] = [];
    const body = rows.map((row) => {
      let xml = '';
      let column = 0;
      const covered = () => {
        for (let above = covering[column]; above && above.rows > 0; above = covering[column]) {
          above.rows--;
          xml += `<w:tc><w:tcPr><w:gridSpan w:val="${above.span}"/><w:vMerge/></w:tcPr><w:p/></w:tc>`;
          column += above.span;
        }
      };
      for (const cell of [...row.children].filter((child) => /^t[dh]$/.test(child.localName))) {
        covered();
        const span = Math.min(50, Math.max(1, Number(cell.getAttribute('colspan')) || 1));
        const down = Math.max(1, Number(cell.getAttribute('rowspan')) || 1);
        if (down > 1) covering[column] = { rows: down - 1, span };
        const length = Math.min(45, Math.max(6, cell.textContent?.trim().length ?? 0)) / span;
        for (let i = column; i < column + span; i++) weights[i] = Math.max(weights[i] ?? 6, length);
        const merge = down > 1 ? '<w:vMerge w:val="restart"/>' : '';
        xml += `<w:tc><w:tcPr><w:gridSpan w:val="${span}"/>${merge}</w:tcPr>${this.cell(cell, look)}</w:tc>`;
        column += span;
      }
      covered();
      return { xml, columns: column };
    });
    const columns = Math.max(0, ...body.map((row) => row.columns));
    if (columns === 0) return;
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const grid = weights.map((weight) => `<w:gridCol w:w="${Math.floor((WIDTH * weight) / total)}"/>`).join('');
    const line = (side: string) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="AAAAAA"/>`;
    const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(line).join('');
    const filled = body.map(({ xml, columns: used }) => {
      const missing = '<w:tc><w:p/></w:tc>'.repeat(columns - used);
      return `<w:tr>${xml}${missing}</w:tr>`;
    });
    this.out.push(
      `<w:tbl><w:tblPr><w:tblW w:w="${WIDTH}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${filled.join('')}</w:tbl><w:p/>`,
    );
  }

  private cell(cell: Element, look: Look): string {
    const from = this.out.length;
    const block = this.blockOf(cell, { indent: 0 });
    this.inTable = true;
    this.children(cell, lookOf(cell, look), block);
    this.flush(block);
    this.inTable = false;
    return this.out.splice(from).join('') || '<w:p/>';
  }
}

function styles(): string {
  const sizes = [40, 32, 28, 24, 22, 22];
  const headings = sizes.map(
    (size, i) =>
      `<w:style w:type="paragraph" w:styleId="Heading${i + 1}"><w:name w:val="heading ${i + 1}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="${i < 2 ? 320 : 240}" w:after="100"/><w:outlineLvl w:val="${i}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`,
  );
  return `<w:styles xmlns:w="${MAIN}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${headings.join('')}</w:styles>`;
}

/**
 * Keeps the text and its structure, not the design of the page. The page is read without running its
 * scripts or loading anything it names.
 */
export async function documentFromHtml(html: string): Promise<WebDocument> {
  // Safari applies style attributes even here, which the security policy refuses.
  const plain = html.replace(/(<[a-z][^<>]*?\s)style(?=\s*=)/gi, '$1data-style');
  const page = new DOMParser().parseFromString(plain, 'text/html');
  const { pictures, skipped } = await readPictures(page);
  const writer = new Writer(pictures);
  const body = writer.write(page.body);
  const all = [...pictures.values()];
  const relations = [
    `<Relationship Id="styles" Type="${RELATIONS}/styles" Target="styles.xml"/>`,
    ...all.map(({ path }, i) => `<Relationship Id="image${i + 1}" Type="${RELATIONS}/image" Target="${path}"/>`),
    ...writer.links.map(
      (link, i) =>
        `<Relationship Id="link${i + 1}" Type="${RELATIONS}/hyperlink" Target="${escape(link).replace(/"/g, '&quot;')}" TargetMode="External"/>`,
    ),
  ];
  const bytes = archive(
    {
      ...wrapper('word/document.xml', 'wordprocessingml.document.main', {
        'word/styles.xml': 'wordprocessingml.styles',
      }),
      'word/_rels/document.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relations.join('')}</Relationships>`,
      'word/styles.xml': styles(),
      'word/document.xml': `<w:document xmlns:w="${MAIN}" xmlns:r="${RELATIONS}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body || '<w:p/>'}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    },
    Object.fromEntries(all.map((picture) => [`word/${picture.path}`, picture.bytes])),
  );
  return { bytes, skipped };
}

export async function documentFromMarkdown(text: string): Promise<WebDocument> {
  const { marked } = await import('marked');
  // Notes often start with settings between two lines of dashes.
  const content = text.replace(/^\ufeff?---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  return documentFromHtml(await marked.parse(content, { gfm: true }));
}
