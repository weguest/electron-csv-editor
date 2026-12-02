import { Injectable } from '@angular/core';
import { getCsvApi } from '../electron-api';
import { fileNameFromPath } from '../csv';

export interface OpenedFile {
  name: string;
  filePath: string | null;
  content: string;
}

export interface SavedFile {
  name: string;
  filePath: string | null;
}

@Injectable({ providedIn: 'root' })
export class FileService {
  private readonly api = getCsvApi();

  readonly isDesktop = this.api !== undefined;

  async openFile(): Promise<OpenedFile | null> {
    if (this.api) {
      const result = await this.api.openFile();
      if (!result) {
        return null;
      }
      return {
        name: fileNameFromPath(result.filePath),
        filePath: result.filePath,
        content: result.content,
      };
    }

    return this.openWithBrowser();
  }

  async readFromPath(filePath: string): Promise<OpenedFile> {
    if (!this.api) {
      throw new Error('Leitura por caminho só está disponível no aplicativo desktop.');
    }
    const content = await this.api.readFile(filePath);
    return { name: fileNameFromPath(filePath), filePath, content };
  }

  async saveToPath(filePath: string, content: string): Promise<SavedFile> {
    if (!this.api) {
      return this.download(content, fileNameFromPath(filePath));
    }
    await this.api.writeFile({ filePath, content });
    return { name: fileNameFromPath(filePath), filePath };
  }

  async saveAs(content: string, suggestedName: string, currentPath: string | null): Promise<SavedFile | null> {
    if (!this.api) {
      return this.download(content, suggestedName);
    }

    const result = await this.api.saveFileAs({
      content,
      defaultName: suggestedName,
      defaultPath: currentPath,
    });

    if (!result) {
      return null;
    }

    return {
      name: fileNameFromPath(result.filePath),
      filePath: result.filePath,
    };
  }

  private openWithBrowser(): Promise<OpenedFile | null> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain';
      input.style.display = 'none';

      const finish = (value: OpenedFile | null) => {
        input.remove();
        resolve(value);
      };

      input.addEventListener('change', () => {
        const file = input.files?.[0];
        if (!file) {
          finish(null);
          return;
        }
        file
          .text()
          .then((content) => finish({ name: file.name, filePath: null, content }))
          .catch((error: unknown) => {
            input.remove();
            reject(error);
          });
      });

      input.addEventListener('cancel', () => finish(null));
      document.body.appendChild(input);
      input.click();
    });
  }

  private download(content: string, name: string): SavedFile {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name || 'documento.csv';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    return { name: anchor.download, filePath: null };
  }
}
