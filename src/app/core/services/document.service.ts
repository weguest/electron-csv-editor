import { Injectable, computed, inject, signal } from '@angular/core';
import { detectSeparator, normalizeTable, parseCsv, serializeCsv } from '../csv';
import { OpenedFile, SavedFile } from './file.service';
import { SettingsService } from './settings.service';

export interface CellPosition {
  row: number;
  col: number;
}

export interface CellRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

type HistoryEntry =
  | { kind: 'cell'; row: number; col: number; before: string; after: string }
  | {
      kind: 'cells';
      changes: { row: number; col: number; before: string; after: string }[];
    }
  | { kind: 'row-insert'; index: number; values?: string[] }
  | { kind: 'row-delete'; index: number; values: string[] }
  | { kind: 'col-insert'; index: number }
  | { kind: 'col-delete'; index: number; values: string[] }
  | {
      kind: 'block';
      row: number;
      col: number;
      before: string[][];
      after: string[][];
      beforeRows: number;
      beforeCols: number;
      afterRows: number;
      afterCols: number;
    };

const MAX_HISTORY = 250;
const NEW_DOCUMENT_ROWS = 1;
const NEW_DOCUMENT_COLS = 5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

@Injectable({ providedIn: 'root' })
export class DocumentService {
  private readonly settingsService = inject(SettingsService);

  private data: string[][] = [['']];
  private sourceText = '';
  private pendingEdit: { row: number; col: number; before: string } | null = null;
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private readonly revision = signal(0);
  private readonly pendingActive = signal(false);
  private readonly undoAvailable = signal(false);
  private readonly redoAvailable = signal(false);

  /**
   * Matriz atual. `equal: false` garante que os consumidores sejam avisados a
   * cada revisão mesmo que a referência do array externo não mude — essencial
   * para desfazer/refazer refletirem na grade na hora.
   */
  readonly matrix = computed(
    () => {
      this.revision();
      return this.data;
    },
    { equal: () => false },
  );
  readonly version = this.revision.asReadonly();

  readonly rowCount = signal(1);
  readonly colCount = signal(1);
  readonly fileName = signal<string | null>(null);
  readonly filePath = signal<string | null>(null);
  readonly dirty = signal(false);
  readonly hasDocument = signal(false);
  readonly documentToken = signal(0);
  readonly selection = signal<CellPosition | null>(null);
  readonly rangeEnd = signal<CellPosition | null>(null);
  readonly focusTick = signal(0);
  readonly canUndo = computed(() => this.pendingActive() || this.undoAvailable());
  readonly canRedo = computed(() => !this.pendingActive() && this.redoAvailable());

  readonly selectionRange = computed<CellRange | null>(() => {
    const active = this.selection();
    const end = this.rangeEnd() ?? active;
    if (!active || !end) {
      return null;
    }

    return {
      startRow: Math.min(active.row, end.row),
      startCol: Math.min(active.col, end.col),
      endRow: Math.max(active.row, end.row),
      endCol: Math.max(active.col, end.col),
    };
  });

  readonly selectedCellCount = computed(() => {
    const range = this.selectionRange();
    return range
      ? (range.endRow - range.startRow + 1) * (range.endCol - range.startCol + 1)
      : 0;
  });

  createNew(): void {
    this.pendingEdit = null;
    this.data = normalizeTable([
      Array.from({ length: NEW_DOCUMENT_COLS }, () => ''),
    ]);
    this.sourceText = '';
    this.fileName.set('Sem título.csv');
    this.filePath.set(null);
    this.dirty.set(false);
    this.hasDocument.set(true);
    this.documentToken.update((value) => value + 1);
    this.selection.set(this.defaultSelection());
    this.resetHistory();
    this.bump();
  }

  loadFile(file: OpenedFile): void {
    const settings = this.settingsService.settings();
    const parsed = parseCsv(file.content, {
      separator: settings.separator,
      quote: settings.quote,
    });

    this.pendingEdit = null;
    this.data = normalizeTable(parsed);
    this.sourceText = file.content;
    this.fileName.set(file.name);
    this.filePath.set(file.filePath);
    this.dirty.set(false);
    this.hasDocument.set(true);
    this.documentToken.update((value) => value + 1);
    this.selection.set(this.defaultSelection());
    this.resetHistory();
    this.bump();
  }

  serialize(): string {
    const settings = this.settingsService.settings();
    return serializeCsv(this.matrix(), {
      separator: settings.separator,
      quote: settings.quote,
      eol: settings.eol,
      bom: settings.bom,
    });
  }

  /** Cópia dos valores de uma linha (para copiar/colar em planilhas). */
  rowValues(row: number): string[] | null {
    if (row < 0 || row >= this.rowCount()) {
      return null;
    }
    return this.data[row].slice();
  }

  /** Matriz retangular correspondente à seleção atual. */
  selectedRangeValues(): string[][] | null {
    const range = this.selectionRange();
    if (!range) {
      return null;
    }

    const rows: string[][] = [];
    for (let row = range.startRow; row <= range.endRow; row += 1) {
      rows.push(this.data[row].slice(range.startCol, range.endCol + 1));
    }
    return rows;
  }

  /**
   * Aplica várias alterações de célula como um único passo de undo.
   * Usado por localizar/substituir. Retorna quantas células mudaram.
   */
  applyCellChanges(changes: readonly { row: number; col: number; value: string }[]): number {
    this.commitCellEdit();

    const unique = new Map<string, { row: number; col: number; value: string }>();
    for (const change of changes) {
      if (!this.isInside(change.row, change.col)) {
        continue;
      }
      unique.set(`${change.row}:${change.col}`, change);
    }

    const effective: { row: number; col: number; before: string; after: string }[] = [];
    for (const change of unique.values()) {
      const before = this.data[change.row][change.col];
      if (before !== change.value) {
        effective.push({ row: change.row, col: change.col, before, after: change.value });
      }
    }

    if (effective.length === 0) {
      return 0;
    }

    for (const change of effective) {
      this.data[change.row][change.col] = change.after;
    }

    this.pushHistory({ kind: 'cells', changes: effective });
    this.dirty.set(true);
    this.bump();
    return effective.length;
  }

  markSaved(file: SavedFile, content: string): void {
    this.fileName.set(file.name);
    this.filePath.set(file.filePath);
    this.sourceText = content;
    this.dirty.set(false);
  }

  /** Usado quando o separador mudou e a tabela atual deve ser mantida. */
  markDirty(): void {
    this.dirty.set(true);
  }

  /**
   * Reinterpreta o último conteúdo salvo/lido com outro separador.
   * Retorna false quando ainda não existe conteúdo em disco para reler.
   */
  reloadFromSource(separator: string): boolean {
    if (!this.sourceText) {
      return false;
    }

    const settings = this.settingsService.settings();
    const parsed = parseCsv(this.sourceText, { separator, quote: settings.quote });

    this.pendingEdit = null;
    this.data = normalizeTable(parsed);
    this.dirty.set(false);
    this.selection.set(this.defaultSelection());
    this.resetHistory();
    this.bump();
    return true;
  }

  /** Detecta o separador a partir do conteúdo atual. */
  detectSeparator(): string {
    const settings = this.settingsService.settings();
    const text = this.sourceText || this.serialize();
    return detectSeparator(text, settings.separator);
  }

  select(row: number, col: number): void {
    this.selection.set({
      row: clamp(row, 0, this.rowCount() - 1),
      col: clamp(col, 0, this.colCount() - 1),
    });
    this.rangeEnd.set(null);
  }

  /** Estende a seleção até a célula informada, mantendo a célula ativa. */
  extendSelectionTo(row: number, col: number): void {
    if (!this.selection()) {
      this.select(row, col);
      return;
    }

    this.rangeEnd.set({
      row: clamp(row, 0, this.rowCount() - 1),
      col: clamp(col, 0, this.colCount() - 1),
    });
  }

  /**
   * Abre já na primeira linha de dados quando a primeira linha é cabeçalho,
   * evitando que duplicar/copiar sem querer atinja o cabeçalho.
   */
  private defaultSelection(): CellPosition {
    const settings = this.settingsService.settings();
    return {
      row: settings.headerRow && this.data.length > 1 ? 1 : 0,
      col: 0,
    };
  }

  /** Seleciona a célula e pede para a grade mover o foco para ela. */
  focusPosition(row: number, col: number): void {
    this.select(row, col);
    this.focusTick.update((tick) => tick + 1);
  }

  isInside(row: number, col: number): boolean {
    return row >= 0 && row < this.rowCount() && col >= 0 && col < this.colCount();
  }

  beginCellEdit(row: number, col: number): void {
    if (!this.isInside(row, col)) {
      return;
    }
    if (this.pendingEdit?.row === row && this.pendingEdit.col === col) {
      return;
    }
    this.commitCellEdit();
    this.pendingEdit = { row, col, before: this.data[row][col] };
  }

  setCell(row: number, col: number, value: string): void {
    if (!this.isInside(row, col)) {
      return;
    }

    this.beginCellEdit(row, col);

    if (this.data[row][col] === value) {
      return;
    }

    this.data[row][col] = value;
    this.dirty.set(true);
    this.pendingActive.set(true);
    this.bump();
  }

  commitCellEdit(): void {
    const pending = this.pendingEdit;
    this.pendingEdit = null;
    this.pendingActive.set(false);

    if (!pending) {
      return;
    }

    const after = this.data[pending.row]?.[pending.col];
    if (after === undefined || after === pending.before) {
      return;
    }

    this.pushHistory({
      kind: 'cell',
      row: pending.row,
      col: pending.col,
      before: pending.before,
      after,
    });
  }

  /** Cancela a edição corrente (Esc), restaurando o valor ao focar a célula. */
  revertCellEdit(row: number, col: number): void {
    const pending = this.pendingEdit;
    if (!pending || pending.row !== row || pending.col !== col) {
      return;
    }

    this.data[row][col] = pending.before;
    this.pendingEdit = null;
    this.pendingActive.set(false);
    this.bump();
  }

  insertRow(index: number): void {
    const at = clamp(index, 0, this.rowCount());
    this.commitCellEdit();

    const values = Array.from({ length: this.colCount() }, () => '');
    this.data.splice(at, 0, values);
    this.pushHistory({ kind: 'row-insert', index: at });
    this.dirty.set(true);
    this.bump();
    this.clampSelection();
  }

  appendRow(): void {
    this.insertRow(this.rowCount());
  }

  /**
   * Duplica a linha indicada logo abaixo dela. A cópia inteira vira um único
   * passo de undo e a nova linha fica selecionada.
   */
  duplicateRow(index: number): boolean {
    if (index < 0 || index >= this.rowCount()) {
      return false;
    }

    this.commitCellEdit();

    const source = this.data[index];
    const copy = source.slice();
    const insertAt = index + 1;

    this.data.splice(insertAt, 0, copy);
    this.pushHistory({ kind: 'row-insert', index: insertAt, values: copy.slice() });
    this.dirty.set(true);
    this.bump();

    const currentCol = this.selection()?.col ?? 0;
    this.focusPosition(insertAt, currentCol);
    return true;
  }

  deleteRow(index: number): boolean {
    if (this.rowCount() <= 1 || index < 0 || index >= this.rowCount()) {
      return false;
    }

    this.commitCellEdit();
    const [values] = this.data.splice(index, 1);
    this.pushHistory({ kind: 'row-delete', index, values });
    this.dirty.set(true);
    this.bump();
    this.clampSelection();
    return true;
  }

  insertColumn(index: number): void {
    const at = clamp(index, 0, this.colCount());
    this.commitCellEdit();

    for (const row of this.data) {
      row.splice(at, 0, '');
    }

    this.pushHistory({ kind: 'col-insert', index: at });
    this.dirty.set(true);
    this.bump();
    this.clampSelection();
  }

  appendColumn(): void {
    this.insertColumn(this.colCount());
  }

  deleteColumn(index: number): boolean {
    if (this.colCount() <= 1 || index < 0 || index >= this.colCount()) {
      return false;
    }

    this.commitCellEdit();
    const values = this.data.map((row) => row[index] ?? '');

    for (const row of this.data) {
      row.splice(index, 1);
    }

    this.pushHistory({ kind: 'col-delete', index, values });
    this.dirty.set(true);
    this.bump();
    this.clampSelection();
    return true;
  }

  /**
   * Cola um bloco de células a partir de (startRow, startCol), expandindo
   * a tabela quando necessário. O bloco inteiro vira um único passo de undo.
   */
  pasteBlock(startRow: number, startCol: number, block: readonly string[][]): void {
    const trimmed = trimBlock(block);
    if (!trimmed || !this.isInside(startRow, startCol)) {
      return;
    }

    this.commitCellEdit();

    const beforeRows = this.rowCount();
    const beforeCols = this.colCount();
    const blockWidth = trimmed.reduce((width, row) => Math.max(width, row.length), 0);
    const afterRows = Math.max(beforeRows, startRow + trimmed.length);
    const afterCols = Math.max(beforeCols, startCol + blockWidth);

    const before: string[][] = [];
    for (let row = 0; row < Math.min(trimmed.length, beforeRows - startRow); row += 1) {
      before.push(this.data[startRow + row].slice(startCol, beforeCols));
    }

    this.setDimensions(afterRows, afterCols);

    for (let row = 0; row < trimmed.length; row += 1) {
      const target = this.data[startRow + row];
      for (let col = 0; col < trimmed[row].length; col += 1) {
        target[startCol + col] = trimmed[row][col];
      }
    }

    this.pushHistory({
      kind: 'block',
      row: startRow,
      col: startCol,
      before,
      after: trimmed.map((row) => row.slice()),
      beforeRows,
      beforeCols,
      afterRows,
      afterCols,
    });

    this.dirty.set(true);
    this.bump();
    this.clampSelection();
  }

  undo(): void {
    this.commitCellEdit();
    const entry = this.undoStack.pop();
    if (!entry) {
      return;
    }

    this.applyUndo(entry);
    this.redoStack.push(entry);
    this.dirty.set(true);
    this.syncHistory();
    this.bump();
    this.clampSelection();
  }

  redo(): void {
    this.commitCellEdit();
    const entry = this.redoStack.pop();
    if (!entry) {
      return;
    }

    this.applyRedo(entry);
    this.undoStack.push(entry);
    this.dirty.set(true);
    this.syncHistory();
    this.bump();
    this.clampSelection();
  }

  private applyUndo(entry: HistoryEntry): void {
    switch (entry.kind) {
      case 'cell':
        if (this.data[entry.row]?.[entry.col] !== undefined) {
          this.data[entry.row][entry.col] = entry.before;
        }
        break;
      case 'cells':
        for (const change of entry.changes) {
          if (this.data[change.row]?.[change.col] !== undefined) {
            this.data[change.row][change.col] = change.before;
          }
        }
        break;
      case 'row-insert':
        this.data.splice(entry.index, 1);
        break;
      case 'row-delete':
        this.data.splice(entry.index, 0, entry.values.slice());
        break;
      case 'col-insert':
        for (const row of this.data) {
          row.splice(entry.index, 1);
        }
        break;
      case 'col-delete':
        for (let row = 0; row < this.data.length; row += 1) {
          this.data[row].splice(entry.index, 0, entry.values[row] ?? '');
        }
        break;
      case 'block':
        this.setDimensions(entry.beforeRows, entry.beforeCols);
        for (let row = 0; row < entry.before.length; row += 1) {
          for (let col = 0; col < entry.before[row].length; col += 1) {
            this.data[entry.row + row][entry.col + col] = entry.before[row][col];
          }
        }
        break;
    }
  }

  private applyRedo(entry: HistoryEntry): void {
    switch (entry.kind) {
      case 'cell':
        if (this.data[entry.row]?.[entry.col] !== undefined) {
          this.data[entry.row][entry.col] = entry.after;
        }
        break;
      case 'cells':
        for (const change of entry.changes) {
          if (this.data[change.row]?.[change.col] !== undefined) {
            this.data[change.row][change.col] = change.after;
          }
        }
        break;
      case 'row-insert':
        this.data.splice(
          entry.index,
          0,
          entry.values
            ? entry.values.slice()
            : Array.from({ length: this.colCount() }, () => ''),
        );
        break;
      case 'row-delete':
        this.data.splice(entry.index, 1);
        break;
      case 'col-insert':
        for (const row of this.data) {
          row.splice(entry.index, 0, '');
        }
        break;
      case 'col-delete':
        for (const row of this.data) {
          row.splice(entry.index, 1);
        }
        break;
      case 'block':
        this.setDimensions(entry.afterRows, entry.afterCols);
        for (let row = 0; row < entry.after.length; row += 1) {
          for (let col = 0; col < entry.after[row].length; col += 1) {
            this.data[entry.row + row][entry.col + col] = entry.after[row][col];
          }
        }
        break;
    }
  }

  private setDimensions(rows: number, cols: number): void {
    while (this.data.length < rows) {
      this.data.push(Array.from({ length: cols }, () => ''));
    }

    if (this.data.length > rows) {
      this.data.length = rows;
    }

    for (const row of this.data) {
      if (row.length > cols) {
        row.length = cols;
      }
      while (row.length < cols) {
        row.push('');
      }
    }
  }

  private clampSelection(): void {
    const current = this.selection();
    if (!current) {
      return;
    }

    this.rangeEnd.set(null);

    const next = {
      row: clamp(current.row, 0, this.rowCount() - 1),
      col: clamp(current.col, 0, this.colCount() - 1),
    };

    if (next.row !== current.row || next.col !== current.col) {
      this.selection.set(next);
    }
  }

  private pushHistory(entry: HistoryEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
    this.redoStack.length = 0;
    this.syncHistory();
  }

  private resetHistory(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.pendingActive.set(false);
    this.rangeEnd.set(null);
    this.syncHistory();
  }

  private syncHistory(): void {
    this.undoAvailable.set(this.undoStack.length > 0);
    this.redoAvailable.set(this.redoStack.length > 0);
  }

  private bump(): void {
    this.revision.update((value) => value + 1);
    this.rowCount.set(this.data.length);
    this.colCount.set(this.data[0]?.length ?? 1);
  }
}

/** Remove linhas/colunas vazias nas bordas de um bloco colado. */
function trimBlock(block: readonly string[][]): string[][] | null {
  const rows = block.map((row) => row.map((cell) => cell ?? ''));
  while (rows.length > 0 && rows[rows.length - 1].every((cell) => cell === '')) {
    rows.pop();
  }

  if (rows.length === 0) {
    return null;
  }

  let width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  while (width > 0 && rows.every((row) => (row[width - 1] ?? '') === '')) {
    width -= 1;
  }

  if (width === 0) {
    return null;
  }

  return rows.map((row) => {
    const copy = row.slice(0, width);
    while (copy.length < width) {
      copy.push('');
    }
    return copy;
  });
}
