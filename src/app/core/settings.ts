export type ThemePreference = 'system' | 'light' | 'dark';
export type LineEnding = '\n' | '\r\n';

export interface AppSettings {
  /** Separador global, usado ao abrir e salvar arquivos. */
  separator: string;
  /** Detecta o separador de cada arquivo aberto e atualiza a configuração global. */
  autoDetectSeparator: boolean;
  /** Caractere usado para envolver campos. */
  quote: string;
  /** Fim de linha gravado nos arquivos. */
  eol: LineEnding;
  /** Grava BOM UTF-8 no início do arquivo. */
  bom: boolean;
  /** Trata a primeira linha como cabeçalho (apenas apresentação). */
  headerRow: boolean;
  theme: ThemePreference;
}

export const DEFAULT_SETTINGS: AppSettings = {
  separator: ',',
  autoDetectSeparator: true,
  quote: '"',
  eol: '\r\n',
  bom: false,
  headerRow: true,
  theme: 'system',
};

export const THEME_STORAGE_KEY = 'electron-csv-editor-theme';
export const SETTINGS_STORAGE_KEY = 'electron-csv-editor-settings';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isValidQuote(value: string, separator: string): boolean {
  return value.length === 1 && value !== '\n' && value !== '\r' && value !== separator;
}

/** Valida e completa configurações vindas do disco/localStorage. */
export function sanitizeSettings(input: unknown): AppSettings {
  if (!isRecord(input)) {
    return { ...DEFAULT_SETTINGS };
  }

  const separator =
    typeof input['separator'] === 'string' &&
    input['separator'].length === 1 &&
    input['separator'] !== '\n' &&
    input['separator'] !== '\r'
      ? input['separator']
      : DEFAULT_SETTINGS.separator;

  const fallbackQuote = separator === DEFAULT_SETTINGS.quote ? "'" : DEFAULT_SETTINGS.quote;
  const quote =
    typeof input['quote'] === 'string' && isValidQuote(input['quote'], separator)
      ? input['quote']
      : fallbackQuote;

  const eol = input['eol'] === '\n' || input['eol'] === '\r\n' ? input['eol'] : DEFAULT_SETTINGS.eol;

  const theme =
    input['theme'] === 'light' || input['theme'] === 'dark' || input['theme'] === 'system'
      ? input['theme']
      : DEFAULT_SETTINGS.theme;

  return {
    separator,
    autoDetectSeparator:
      typeof input['autoDetectSeparator'] === 'boolean'
        ? input['autoDetectSeparator']
        : DEFAULT_SETTINGS.autoDetectSeparator,
    quote,
    eol,
    bom: typeof input['bom'] === 'boolean' ? input['bom'] : DEFAULT_SETTINGS.bom,
    headerRow:
      typeof input['headerRow'] === 'boolean' ? input['headerRow'] : DEFAULT_SETTINGS.headerRow,
    theme,
  };
}
