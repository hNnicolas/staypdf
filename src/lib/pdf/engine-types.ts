export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface EditRun {
  len: number;
  font_size_pt: number;
  color: Rgba;
  bold: boolean;
  italic: boolean;
  font_family: string;
}

export interface EditLine {
  id: number;
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  baseline: number;
  font_size_pt: number;
  char_spacing_pt: number;
  horiz_scale: number;
  align: 'Left' | 'Right' | 'Center' | 'Justify' | string;
  runs: EditRun[];
  run_fonts: (number | null)[];
  background: Rgba;
}

export interface EditPage {
  width_pt: number;
  height_pt: number;
  lines: EditLine[];
}

export interface EditFont {
  family: string;
  bold: boolean;
  italic: boolean;
  size_adjust_pct: number;
}

export interface EditView {
  pages: EditPage[];
  fonts: EditFont[];
}

export interface LineEdit {
  page_index: number;
  line_id: number;
  text: string;
}

export interface LineOutcome {
  page_index: number;
  line_id: number;
  /** The old text could not be removed and was covered instead. */
  covered: boolean;
  /** Characters the PDF's fonts lack, drawn in another font. */
  substituted: string;
}

export interface SaveReport {
  lines: LineOutcome[];
  reach: { page_index: number; line_id: number; x0: number; x1: number }[];
}

export type EngineErrorCode =
  | 'corrupt'
  | 'encrypted'
  | 'unsupported'
  | 'page_out_of_range'
  | 'render_failed'
  | 'bad_request'
  | 'busy'
  | 'no_document'
  | 'load_failed'
  | 'too_slow'
  | 'cancelled';

/** `exact`: text boxes at their place. `flow`: plain paragraphs. */
export type DocxLayout = 'exact' | 'flow';

export interface ConvertReport {
  words: number;
  pages: number;
}

export type Request =
  | { id: number; type: 'open'; bytes: Uint8Array }
  | { id: number; type: 'font'; index: number }
  | { id: number; type: 'preview'; page: number; edits: LineEdit[]; dpi: number }
  | { id: number; type: 'save'; edits: LineEdit[] }
  | { id: number; type: 'convert'; bytes: Uint8Array; layout: DocxLayout };

export type Response = { id: number; ok: true; value: unknown } | { id: number; ok: false; code: EngineErrorCode };
