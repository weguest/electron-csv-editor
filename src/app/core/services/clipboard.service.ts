import { Injectable } from '@angular/core';
import { rowsToHtml, rowsToTsv } from '../csv';
import { getCsvApi } from '../electron-api';

@Injectable({ providedIn: 'root' })
export class ClipboardService {
  private readonly api = getCsvApi();

  async copyText(text: string): Promise<void> {
    await this.write(text);
  }

  async copyRows(rows: readonly (readonly string[])[]): Promise<void> {
    await this.write(rowsToTsv(rows), rowsToHtml(rows));
  }

  private async write(text: string, html?: string): Promise<void> {
    if (this.api) {
      await this.api.copyText({ text, html });
      return;
    }

    const clipboard = navigator.clipboard;

    if (
      html &&
      clipboard &&
      typeof ClipboardItem !== 'undefined' &&
      typeof clipboard.write === 'function'
    ) {
      try {
        await clipboard.write([
          new ClipboardItem({
            'text/plain': new Blob([text], { type: 'text/plain' }),
            'text/html': new Blob([html], { type: 'text/html' }),
          }),
        ]);
        return;
      } catch {
        // Alguns navegadores negam HTML; tenta texto simples.
      }
    }

    if (clipboard && typeof clipboard.writeText === 'function') {
      await clipboard.writeText(text);
      return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();

    if (!copied) {
      throw new Error('Não foi possível acessar a área de transferência.');
    }
  }
}
