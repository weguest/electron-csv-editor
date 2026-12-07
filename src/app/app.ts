import {
  Component,
  DestroyRef,
  HostListener,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { AppSettings } from './core/settings';
import {
  columnLetter,
  detectSeparator,
  eolLabel,
  fileNameFromPath,
  separatorLabel,
  separatorShortLabel,
} from './core/csv';
import { MenuAction, getCsvApi } from './core/electron-api';
import { ConfirmService } from './core/services/confirm.service';
import { ClipboardService } from './core/services/clipboard.service';
import { DocumentService } from './core/services/document.service';
import { FileService, OpenedFile, SavedFile } from './core/services/file.service';
import { SearchService } from './core/services/search.service';
import { SettingsService } from './core/services/settings.service';
import { ToastService } from './core/services/toast.service';
import { ConfirmDialogComponent } from './components/confirm-dialog.component';
import { CsvGridComponent } from './components/csv-grid.component';
import { FindDialogComponent } from './components/find-dialog.component';
import { SettingsDialogComponent } from './components/settings-dialog.component';
import { ToastsComponent } from './components/toasts.component';
import { ToolbarComponent } from './components/toolbar.component';
import { IconComponent, IconName } from './shared/icon.component';

@Component({
  selector: 'app-root',
  imports: [
    ToolbarComponent,
    CsvGridComponent,
    FindDialogComponent,
    SettingsDialogComponent,
    ConfirmDialogComponent,
    ToastsComponent,
    IconComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly doc = inject(DocumentService);
  protected readonly settings = inject(SettingsService);
  protected readonly search = inject(SearchService);
  protected readonly toast = inject(ToastService);

  private readonly files = inject(FileService);
  private readonly confirm = inject(ConfirmService);
  private readonly clipboard = inject(ClipboardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = getCsvApi();

  private dragDepth = 0;

  protected readonly settingsOpen = signal(false);
  protected readonly dragging = signal(false);

  protected readonly separatorShortLabel = separatorShortLabel;
  protected readonly separatorLabel = separatorLabel;
  protected readonly eolLabel = eolLabel;

  protected readonly selectionLabel = computed(() => {
    const range = this.doc.selectionRange();
    if (!range) {
      return null;
    }

    const start = `${columnLetter(range.startCol)}${range.startRow + 1}`;
    if (range.startRow === range.endRow && range.startCol === range.endCol) {
      return start;
    }

    return `${start}:${columnLetter(range.endCol)}${range.endRow + 1}`;
  });

  protected readonly saveState = computed(() => {
    if (!this.doc.hasDocument()) {
      return '';
    }
    if (this.doc.dirty()) {
      return 'Alterações não salvas';
    }
    return this.doc.filePath() ? 'Salvo' : 'Ainda não salvo';
  });

  protected readonly shapeSummary = computed(() => {
    const rows = this.doc.rowCount();
    const cols = this.doc.colCount();
    return `${rows} ${rows === 1 ? 'linha' : 'linhas'} · ${cols} ${cols === 1 ? 'coluna' : 'colunas'}`;
  });

  protected readonly themeLabel = computed(() => {
    switch (this.settings.settings().theme) {
      case 'light':
        return 'Claro';
      case 'dark':
        return 'Escuro';
      default:
        return 'Sistema';
    }
  });

  protected readonly themeIcon = computed<IconName>(() => {
    switch (this.settings.settings().theme) {
      case 'light':
        return 'sun';
      case 'dark':
        return 'moon';
      default:
        return 'monitor';
    }
  });

  constructor() {
    effect(() => {
      const name = this.doc.fileName() ?? 'Electron CSV Editor';
      const dirty = this.doc.dirty();
      const title = this.doc.hasDocument()
        ? `${name}${dirty ? ' •' : ''} — Electron CSV Editor`
        : 'Electron CSV Editor';

      document.title = title;
      this.api?.setTitle(title);
      this.api?.setDirty(this.doc.hasDocument() && dirty);
    });

    if (this.api) {
      const offMenu = this.api.onMenuAction((action) => this.handleMenuAction(action));
      const offClose = this.api.onSaveAndClose(() => {
        void this.saveAndClose();
      });
      const offOpen = this.api.onOpenFile((payload) => {
        void this.openExternalFile(payload);
      });

      this.destroyRef.onDestroy(() => {
        offMenu();
        offClose();
        offOpen();
      });
    }

    afterNextRender(() => {
      void this.openStartupFile();
    });
  }

  protected themeTitle(): string {
    return `Tema: ${this.themeLabel()} — clique para alternar`;
  }

  protected openSettings(): void {
    this.settingsOpen.set(true);
  }

  protected openFind(mode: 'find' | 'replace' = 'find'): void {
    this.search.openAt(mode);
  }

  protected async newDocument(): Promise<void> {
    if (!(await this.confirmDiscard())) {
      return;
    }
    this.doc.createNew();
  }

  protected async openFile(): Promise<void> {
    if (!(await this.confirmDiscard())) {
      return;
    }

    try {
      const file = await this.files.openFile();
      if (file) {
        await this.loadOpenedFile(file);
      }
    } catch (error) {
      this.toast.error('Não foi possível abrir o arquivo', errorMessage(error));
    }
  }

  protected async save(): Promise<boolean> {
    return this.persist(false);
  }

  protected async saveAs(): Promise<boolean> {
    return this.persist(true);
  }

  protected async applySettings(next: AppSettings): Promise<void> {
    const previous = this.settings.settings();

    if (next.separator !== previous.separator && this.doc.hasDocument()) {
      const result = await this.confirm.ask({
        title: `Novo separador: ${separatorShortLabel(next.separator)}`,
        message: 'Como aplicar o novo separador ao documento aberto?',
        detail:
          'Reinterpretar relê o último arquivo salvo usando o novo separador. Manter a tabela preserva os dados atuais e grava o arquivo convertido ao salvar.',
        confirmLabel: 'Reinterpretar arquivo',
        alternativeLabel: 'Manter a tabela',
        cancelLabel: 'Cancelar',
        tone: 'info',
      });

      if (result === 'cancel') {
        return;
      }

      if (result === 'alternative' || !this.doc.reloadFromSource(next.separator)) {
        this.doc.markDirty();
      }
    }

    await this.settings.update(next);
    this.settingsOpen.set(false);

    if (next.separator !== previous.separator) {
      this.toast.info('Separador atualizado', separatorLabel(next.separator));
    }
  }

  @HostListener('window:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    const modifier = event.ctrlKey || event.metaKey;
    if (!modifier) {
      return;
    }

    if (document.querySelector('dialog[open]')) {
      const openDialog = document.querySelector('dialog[open]');
      const key = event.key.toLowerCase();
      const isFindDialog = openDialog?.classList.contains('find-dialog') ?? false;
      if (!(isFindDialog && (key === 'f' || key === 'h'))) {
        return;
      }
    }

    switch (event.key.toLowerCase()) {
      case 'n':
        event.preventDefault();
        void this.newDocument();
        break;
      case 'o':
        event.preventDefault();
        void this.openFile();
        break;
      case 's':
        event.preventDefault();
        void (event.shiftKey ? this.saveAs() : this.save());
        break;
      case 'z':
        if (this.shouldUseTextHistory(event)) {
          break;
        }
        event.preventDefault();
        if (event.shiftKey) {
          this.doc.redo();
        } else {
          this.doc.undo();
        }
        break;
      case 'y':
        if (this.shouldUseTextHistory(event)) {
          break;
        }
        event.preventDefault();
        this.doc.redo();
        break;
      case 'd':
        event.preventDefault();
        this.duplicateSelectedRow();
        break;
      case 'c':
        if (event.shiftKey) {
          event.preventDefault();
          void this.copySelection();
        } else {
          const target = event.target;
          const isGridCell =
            target instanceof HTMLInputElement && target.hasAttribute('data-cell');
          if (isGridCell && this.doc.selectedCellCount() > 1) {
            event.preventDefault();
            void this.copySelection();
          }
        }
        break;
      case 'f':
        event.preventDefault();
        this.openFind('find');
        break;
      case 'h':
        event.preventDefault();
        this.openFind('replace');
        break;
      case ',':
        event.preventDefault();
        this.openSettings();
        break;
      default:
        break;
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (!this.api && this.doc.dirty()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  protected onDragEnter(event: DragEvent): void {
    if (!this.hasFiles(event)) {
      return;
    }
    this.dragDepth += 1;
    this.dragging.set(true);
  }

  protected onDragOver(event: DragEvent): void {
    if (!this.hasFiles(event)) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
    if (!this.dragging()) {
      this.dragging.set(true);
    }
  }

  protected onDragLeave(): void {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) {
      this.dragging.set(false);
    }
  }

  protected async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragDepth = 0;
    this.dragging.set(false);

    const file = event.dataTransfer?.files?.[0];
    if (!file) {
      return;
    }

    if (!(await this.confirmDiscard())) {
      return;
    }

    try {
      const opened = await this.readDroppedFile(file);
      await this.loadOpenedFile(opened);
    } catch (error) {
      this.toast.error('Não foi possível abrir o arquivo', errorMessage(error));
    }
  }

  private hasFiles(event: DragEvent): boolean {
    return event.dataTransfer?.types.includes('Files') ?? false;
  }

  private async readDroppedFile(file: File): Promise<OpenedFile> {
    if (this.api) {
      try {
        const path = this.api.getPathForFile(file);
        if (path) {
          return await this.files.readFromPath(path);
        }
      } catch {
        // Sem caminho local: lê o conteúdo pelo navegador.
      }
    }

    return { name: file.name, filePath: null, content: await file.text() };
  }

  private async loadOpenedFile(file: OpenedFile): Promise<void> {
    const settings = this.settings.settings();

    if (settings.autoDetectSeparator && file.content.trim()) {
      const detected = detectSeparator(file.content, settings.separator);
      if (detected !== settings.separator) {
        await this.settings.update({ ...settings, separator: detected });
        this.toast.info(
          'Separador detectado',
          `${separatorLabel(detected)}. A configuração global foi atualizada.`,
        );
      }
    }

    this.doc.loadFile(file);
  }

  private async openStartupFile(): Promise<void> {
    if (!this.api) {
      return;
    }

    try {
      const startup = await this.api.getStartupFile();
      if (!startup) {
        return;
      }

      await this.loadOpenedFile({
        name: fileNameFromPath(startup.filePath),
        filePath: startup.filePath,
        content: startup.content,
      });
    } catch (error) {
      this.toast.error('Não foi possível abrir o arquivo inicial', errorMessage(error));
    }
  }

  private async openExternalFile(payload: { filePath: string; content: string }): Promise<void> {
    if (!(await this.confirmDiscard())) {
      return;
    }

    try {
      await this.loadOpenedFile({
        name: fileNameFromPath(payload.filePath),
        filePath: payload.filePath,
        content: payload.content,
      });
    } catch (error) {
      this.toast.error('Não foi possível abrir o arquivo', errorMessage(error));
    }
  }

  private async persist(forceDialog: boolean): Promise<boolean> {
    if (!this.doc.hasDocument()) {
      return false;
    }

    this.doc.commitCellEdit();
    const content = this.doc.serialize();
    const currentPath = this.doc.filePath();

    try {
      let saved: SavedFile | null;

      if (!forceDialog && currentPath) {
        saved = await this.files.saveToPath(currentPath, content);
      } else {
        saved = await this.files.saveAs(
          content,
          this.doc.fileName() ?? 'documento.csv',
          currentPath,
        );
      }

      if (!saved) {
        return false;
      }

      this.doc.markSaved(saved, content);
      this.toast.success('Arquivo salvo', saved.name);
      return true;
    } catch (error) {
      this.toast.error('Não foi possível salvar o arquivo', errorMessage(error));
      return false;
    }
  }

  private duplicateSelectedRow(): void {
    if (!this.doc.hasDocument()) {
      return;
    }

    const row = this.doc.selection()?.row ?? 0;
    this.doc.duplicateRow(row);
  }

  private shouldUseTextHistory(event: KeyboardEvent): boolean {
    const target = event.target;
    const isTextInput =
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
    const isGridCell = target instanceof HTMLInputElement && target.hasAttribute('data-cell');
    return isTextInput && !isGridCell;
  }

  protected async copyRow(row: number): Promise<void> {
    const values = this.doc.rowValues(row);
    if (!values) {
      return;
    }

    try {
      await this.clipboard.copyRows([values]);
      this.toast.success('Linha copiada', `Linha ${row + 1} pronta para colar no Excel.`);
    } catch (error) {
      this.toast.error('Não foi possível copiar a linha', errorMessage(error));
    }
  }

  protected async copySelection(): Promise<void> {
    const range = this.doc.selectionRange();
    const rows = this.doc.selectedRangeValues();
    if (!range || !rows || rows.length === 0) {
      return;
    }

    try {
      await this.clipboard.copyRows(rows);
      const count = this.doc.selectedCellCount();
      const summary = count > 1 ? `${this.selectionLabel()} · ${count} células` : this.selectionLabel();
      this.toast.success(
        'Seleção copiada',
        `${summary} pronta${count > 1 ? 's' : ''} para colar no Excel.`,
      );
    } catch (error) {
      this.toast.error('Não foi possível copiar a seleção', errorMessage(error));
    }
  }

  private async copyFromShortcut(): Promise<void> {
    const active = document.activeElement;
    const input =
      active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active : null;

    // Em campos de texto fora da grade (localizar, configurações), copia a
    // seleção do próprio campo, mesmo que exista um intervalo na planilha.
    if (input && !(input instanceof HTMLInputElement && input.hasAttribute('data-cell'))) {
      await this.copyInputSelection(input);
      return;
    }

    if (this.doc.selectedCellCount() > 1) {
      await this.copySelection();
      return;
    }

    if (input) {
      await this.copyInputSelection(input);
    }
  }

  private async copyInputSelection(input: HTMLInputElement | HTMLTextAreaElement): Promise<void> {
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    if (end <= start) {
      return;
    }

    try {
      await this.clipboard.copyText(input.value.slice(start, end));
    } catch (error) {
      this.toast.error('Não foi possível copiar', errorMessage(error));
    }
  }

  private async confirmDiscard(): Promise<boolean> {
    if (!this.doc.hasDocument() || !this.doc.dirty()) {
      return true;
    }

    const result = await this.confirm.ask({
      title: 'Alterações não salvas',
      message: `Deseja salvar as alterações em “${this.doc.fileName() ?? 'documento'}” antes de continuar?`,
      confirmLabel: 'Salvar',
      alternativeLabel: 'Descartar',
      cancelLabel: 'Cancelar',
      tone: 'info',
    });

    if (result === 'cancel') {
      return false;
    }

    if (result === 'alternative') {
      return true;
    }

    return this.save();
  }

  private async saveAndClose(): Promise<void> {
    if (this.doc.hasDocument() && this.doc.dirty()) {
      const saved = await this.save();
      if (!saved) {
        return;
      }
    }

    this.api?.closeConfirmed();
  }

  private handleMenuAction(action: MenuAction): void {
    if (action === 'copy') {
      void this.copyFromShortcut();
      return;
    }

    if (action === 'undo' || action === 'redo') {
      const active = document.activeElement;
      const isTextInput =
        active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
      const isGridCell = active instanceof HTMLInputElement && active.hasAttribute('data-cell');
      if (isTextInput && !isGridCell) {
        document.execCommand(action);
        active.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
    }

    if (this.settingsOpen()) {
      return;
    }

    switch (action) {
      case 'new':
        void this.newDocument();
        break;
      case 'open':
        void this.openFile();
        break;
      case 'save':
        void this.save();
        break;
      case 'save-as':
        void this.saveAs();
        break;
      case 'undo':
        this.doc.undo();
        break;
      case 'redo':
        this.doc.redo();
        break;
      case 'duplicate-row':
        this.duplicateSelectedRow();
        break;
      case 'copy-selection':
        void this.copySelection();
        break;
      case 'find':
        this.openFind('find');
        break;
      case 'replace':
        this.openFind('replace');
        break;
      case 'settings':
        this.openSettings();
        break;
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
