/**
 * Utilidades de CSV: leitura, escrita, detecção de separador e formatação.
 * Tudo aqui é puro (sem dependências de Angular/Electron) para ser testável.
 */

export interface ParseOptions {
  /** Separador de campos (um único caractere). */
  separator: string;
  /** Caractere de aspas (um único caractere). */
  quote?: string;
}

export interface SerializeOptions {
  separator: string;
  quote?: string;
  eol?: '\n' | '\r\n';
  /** Prefixa o conteúdo com BOM UTF-8 (útil para o Excel). */
  bom?: boolean;
  /** Adiciona quebra de linha no final do arquivo. */
  trailingNewline?: boolean;
}

export const BOM = '\uFEFF';

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/**
 * Lê um CSV seguindo o essencial da RFC 4180, mas de forma tolerante:
 * - aceita LF, CRLF e CR como fim de linha;
 * - aceita aspas apenas no início de um campo;
 * - entende aspas duplicadas ("" -> ");
 * - preserva quebras de linha dentro de campos entre aspas;
 * - ignora um BOM no começo.
 */
export function parseCsv(text: string, options: ParseOptions): string[][] {
  const source = stripBom(text);
  const separator = options.separator || ',';
  const quote = options.quote || '"';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let lineStarted = false;
  let i = 0;

  while (i < source.length) {
    const char = source[i];

    if (inQuotes) {
      if (char === quote) {
        if (source[i + 1] === quote) {
          field += quote;
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += char;
      i += 1;
      continue;
    }

    if (char === quote && field.length === 0) {
      inQuotes = true;
      lineStarted = true;
      i += 1;
      continue;
    }

    if (char === separator) {
      row.push(field);
      field = '';
      lineStarted = true;
      i += 1;
      continue;
    }

    if (char === '\r' || char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      lineStarted = false;
      i += char === '\r' && source[i + 1] === '\n' ? 2 : 1;
      continue;
    }

    field += char;
    lineStarted = true;
    i += 1;
  }

  if (lineStarted || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/** Escapa um campo quando necessário. */
function formatField(value: string, separator: string, quote: string): string {
  const needsQuotes =
    value.includes(separator) ||
    value.includes(quote) ||
    value.includes('\n') ||
    value.includes('\r');

  if (!needsQuotes) {
    return value;
  }

  return quote + value.split(quote).join(quote + quote) + quote;
}

export function serializeCsv(rows: readonly (readonly string[])[], options: SerializeOptions): string {
  const separator = options.separator || ',';
  const quote = options.quote || '"';
  const eol = options.eol ?? '\n';
  const trailingNewline = options.trailingNewline ?? true;

  let out = rows
    .map((row) => row.map((value) => formatField(value ?? '', separator, quote)).join(separator))
    .join(eol);

  if (trailingNewline && rows.length > 0) {
    out += eol;
  }

  return (options.bom ? BOM : '') + out;
}

/** Linha em texto TSV, formato entendido por Excel, Sheets e editores. */
export function rowToTsv(row: readonly string[]): string {
  return row
    .map((value) => {
      const text = value ?? '';
      return /[\t\r\n"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
    })
    .join('\t');
}

/** Várias linhas em TSV, separadas por CRLF (padrão de planilhas). */
export function rowsToTsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => rowToTsv(row)).join('\r\n');
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function htmlCell(value: string): string {
  return `<td>${escapeHtml(value ?? '').replace(/\r\n|\r|\n/g, '<br>')}</td>`;
}

/** Tabela HTML com uma ou mais linhas; o Excel usa esse formato ao colar. */
export function rowsToHtml(rows: readonly (readonly string[])[]): string {
  const body = rows
    .map((row) => `<tr>${row.map((value) => htmlCell(value ?? '')).join('')}</tr>`)
    .join('');

  return `<html><head><meta charset="utf-8"></head><body><table><tbody>${body}</tbody></table></body></html>`;
}

/** Linha como tabela HTML; o Excel usa esse formato ao colar e preserva as células. */
export function rowToHtml(row: readonly string[]): string {
  return rowsToHtml([row]);
}

/**
 * Garante uma tabela retangular com pelo menos uma célula.
 * Linhas mais curtas são preenchidas com campos vazios.
 */
export function normalizeTable(rows: string[][]): string[][] {
  let width = 1;
  for (const row of rows) {
    if (row.length > width) {
      width = row.length;
    }
  }

  if (rows.length === 0) {
    return [['']];
  }

  return rows.map((row) => {
    if (row.length === width) {
      return row;
    }
    const copy = row.slice();
    while (copy.length < width) {
      copy.push('');
    }
    return copy;
  });
}

export const SEPARATOR_CANDIDATES = [',', ';', '\t', '|'] as const;

/**
 * Tenta adivinhar o separador olhando a consistência do número de colunas
 * nas primeiras linhas. Retorna `fallback` quando não há evidência suficiente.
 */
export function detectSeparator(
  text: string,
  fallback = ',',
  candidatesInput: readonly string[] = SEPARATOR_CANDIDATES,
): string {
  if (!text.trim()) {
    return fallback;
  }

  let sample = text.slice(0, 64 * 1024);
  if (text.length > sample.length) {
    const lastBreak = sample.lastIndexOf('\n');
    if (lastBreak > 1024) {
      sample = sample.slice(0, lastBreak);
    }
  }

  let best = fallback;
  let bestScore = 0;

  const candidates: readonly string[] = candidatesInput.includes(fallback)
    ? candidatesInput
    : [fallback, ...candidatesInput];

  for (const candidate of candidates) {
    const rows = parseCsv(sample, { separator: candidate });
    const counts = new Map<number, number>();
    let considered = 0;

    for (const row of rows.slice(0, 40)) {
      if (row.length === 1 && row[0] === '') {
        continue;
      }
      counts.set(row.length, (counts.get(row.length) ?? 0) + 1);
      considered += 1;
    }

    if (considered === 0) {
      continue;
    }

    let modeColumns = 1;
    let modeFrequency = 0;
    for (const [columns, frequency] of counts) {
      if (columns > 1 && frequency > modeFrequency) {
        modeColumns = columns;
        modeFrequency = frequency;
      }
    }

    if (modeColumns <= 1) {
      continue;
    }

    const consistency = modeFrequency / considered;
    const sampleWeight = 1 + Math.log2(Math.min(considered, 20) + 1);
    const score = (modeColumns - 1) * consistency * consistency * sampleWeight;

    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return bestScore > 0 ? best : fallback;
}

/** Nome curto do separador, para a barra de status. */
export function separatorShortLabel(separator: string): string {
  if (separator === '\t') {
    return 'Tab';
  }
  return separator;
}

/** Nome descritivo do separador. */
export function separatorLabel(separator: string): string {
  switch (separator) {
    case ',':
      return 'Vírgula (,)';
    case ';':
      return 'Ponto e vírgula (;)';
    case '\t':
      return 'Tabulação';
    case '|':
      return 'Pipe (|)';
    default:
      return `Personalizado (${separator})`;
  }
}

export function eolLabel(eol: '\n' | '\r\n'): string {
  return eol === '\r\n' ? 'CRLF' : 'LF';
}

/** 0 -> A, 25 -> Z, 26 -> AA. */
export function columnLetter(index: number): string {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const remainder = (n - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

export function fileNameFromPath(filePath: string): string {
  const pieces = filePath.split(/[\\/]/);
  return pieces[pieces.length - 1] || filePath;
}

/** Um separador válido é exatamente um caractere e não é quebra de linha. */
export function isValidSeparator(value: string): boolean {
  return value.length === 1 && value !== '\n' && value !== '\r';
}
