import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitizeSettings } from './settings';

describe('sanitizeSettings', () => {
  it('usa os valores padrão quando não há configuração', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('inválido')).toEqual(DEFAULT_SETTINGS);
  });

  it('aceita uma configuração válida', () => {
    const settings = sanitizeSettings({
      separator: ';',
      autoDetectSeparator: false,
      quote: "'",
      eol: '\n',
      bom: true,
      headerRow: false,
      theme: 'dark',
    });

    expect(settings).toEqual({
      separator: ';',
      autoDetectSeparator: false,
      quote: "'",
      eol: '\n',
      bom: true,
      headerRow: false,
      theme: 'dark',
    });
  });

  it('rejeita separador inválido e aspas iguais ao separador', () => {
    const settings = sanitizeSettings({
      separator: ';;',
      quote: ';;',
      eol: 'CRLF',
      theme: 'neon',
    });

    expect(settings.separator).toBe(DEFAULT_SETTINGS.separator);
    expect(settings.quote).toBe(DEFAULT_SETTINGS.quote);
    expect(settings.eol).toBe(DEFAULT_SETTINGS.eol);
    expect(settings.theme).toBe(DEFAULT_SETTINGS.theme);
  });

  it('corrige aspas iguais ao separador', () => {
    const settings = sanitizeSettings({ separator: '"', quote: '"', bom: 'sim' });
    expect(settings.separator).toBe('"');
    expect(settings.quote).toBe("'");
    expect(settings.bom).toBe(DEFAULT_SETTINGS.bom);
  });
});
