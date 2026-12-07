export type MenuAction =
  | 'new'
  | 'open'
  | 'save'
  | 'save-as'
  | 'undo'
  | 'redo'
  | 'duplicate-row'
  | 'copy'
  | 'copy-selection'
  | 'find'
  | 'replace'
  | 'settings';

export interface OpenedFilePayload {
  filePath: string;
  content: string;
}

export interface SavePayload {
  content: string;
  defaultName: string;
  defaultPath?: string | null;
}

export interface SavedFilePayload {
  filePath: string;
}

export interface ClipboardPayload {
  text: string;
  html?: string;
}

export interface CsvApi {
  openFile(): Promise<OpenedFilePayload | null>;
  readFile(filePath: string): Promise<string>;
  saveFileAs(payload: SavePayload): Promise<SavedFilePayload | null>;
  writeFile(payload: { filePath: string; content: string }): Promise<void>;
  loadSettings(): Promise<unknown>;
  saveSettings(settings: unknown): Promise<void>;
  getStartupFile(): Promise<OpenedFilePayload | null>;
  getPathForFile(file: File): string;
  copyText(payload: ClipboardPayload): Promise<void>;
  setDirty(value: boolean): void;
  setTitle(title: string): void;
  closeConfirmed(): void;
  onMenuAction(callback: (action: MenuAction) => void): () => void;
  onSaveAndClose(callback: () => void): () => void;
  onOpenFile(callback: (payload: OpenedFilePayload) => void): () => void;
}

declare global {
  interface Window {
    csvApi?: CsvApi;
  }
}

export function getCsvApi(): CsvApi | undefined {
  return typeof window === 'undefined' ? undefined : window.csvApi;
}
