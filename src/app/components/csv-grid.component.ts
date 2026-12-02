import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { columnLetter, parseCsv } from '../core/csv';
import { DocumentService } from '../core/services/document.service';
import { SettingsService } from '../core/services/settings.service';
import { CellValueDirective } from '../shared/cell-value.directive';

const ROW_HEIGHT = 30;
const HEADER_HEIGHT = 44;
const ROW_NUMBER_WIDTH = 54;
const COLUMN_WIDTH = 180;
const OVERSCAN = 6;

@Component({
  selector: 'app-csv-grid',
  imports: [CellValueDirective],
  template: `
    <div class="grid-scroll" #viewport (scroll)="onScroll($event)">
      <div
        class="grid-content"
        [style.min-width.px]="totalWidth()"
      >
        <div class="grid-header" [style.grid-template-columns]="template()">
          <div class="corner" title="Linhas e colunas">#</div>
          @for (col of columns(); track col) {
            <div class="col-head" [class.is-active]="doc.selection()?.col === col">
              <span class="col-letter">{{ colLetter(col) }}</span>
              @if (settings.settings().headerRow) {
                <span
                  class="col-name"
                  [title]="doc.matrix()[0]?.[col] ?? ''"
                >{{ doc.matrix()[0]?.[col] ?? '' }}</span>
              }
            </div>
          }
        </div>

        <div class="spacer" [style.height.px]="topPad()"></div>

        @for (row of visibleRows(); track row) {
          <div
            class="grid-row"
            [class.is-alt]="row % 2 === 1"
            [class.is-header]="isHeaderRow(row)"
            [style.grid-template-columns]="template()"
          >
            <div
              class="row-num"
              [title]="isHeaderRow(row) ? 'Linha de cabeçalho' : 'Linha ' + (row + 1)"
              (click)="focusCell(row, 0)"
            >
              {{ row + 1 }}
            </div>

            @for (col of columns(); track col) {
              <div class="cell" [class.is-selected]="isSelected(row, col)">
                <input
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  autocapitalize="off"
                  [attr.data-cell]="row + ':' + col"
                  [attr.aria-label]="'Linha ' + (row + 1) + ', coluna ' + colLetter(col)"
                  [appCellValue]="doc.matrix()[row]?.[col] ?? ''"
                  (focus)="onCellFocus(row, col)"
                  (blur)="doc.commitCellEdit()"
                  (input)="onCellInput(row, col, $event)"
                  (keydown)="onCellKeydown(row, col, $event)"
                  (paste)="onCellPaste(row, col, $event)"
                />
              </div>
            }
          </div>
        }

        <div class="spacer" [style.height.px]="bottomPad()"></div>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-height: 0;
      min-width: 0;
    }

    .grid-scroll {
      flex: 1;
      overflow: auto;
      background: var(--bg-grid);
      position: relative;
      scrollbar-color: var(--line-strong) transparent;
    }

    .grid-scroll::-webkit-scrollbar {
      width: 12px;
      height: 12px;
    }

    .grid-scroll::-webkit-scrollbar-track {
      background: transparent;
    }

    .grid-scroll::-webkit-scrollbar-thumb {
      background: var(--line-strong);
      border: 3px solid var(--bg-grid);
      border-radius: 999px;
    }

    .grid-scroll::-webkit-scrollbar-thumb:hover {
      background: var(--faint);
    }

    .grid-content {
      width: 100%;
      min-width: 100%;
    }

    .grid-header {
      position: sticky;
      top: 0;
      z-index: 20;
      display: grid;
      height: ${HEADER_HEIGHT}px;
      background: var(--header-bg);
      border-bottom: 1px solid var(--line-strong);
      box-shadow: 0 6px 14px -14px rgba(0, 0, 0, 0.45);
    }

    .corner {
      position: sticky;
      left: 0;
      z-index: 30;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--header-bg);
      border-right: 1px solid var(--line-strong);
      font-family: var(--font-mono);
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: var(--faint);
      user-select: none;
    }

    .col-head {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 1px;
      padding: 0 10px;
      border-right: 1px solid var(--line);
      min-width: 0;
      background: transparent;
    }

    .col-head.is-active {
      background: var(--col-active);
    }

    .col-letter {
      font-family: var(--font-mono);
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: var(--faint);
      line-height: 1;
    }

    .col-head.is-active .col-letter {
      color: var(--accent-strong);
    }

    .col-name {
      font-size: 11px;
      font-weight: 600;
      line-height: 1.25;
      color: var(--ink-soft);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .spacer {
      width: 1px;
    }

    .grid-row {
      display: grid;
      height: ${ROW_HEIGHT}px;
      background: var(--bg-grid);
      border-bottom: 1px solid var(--line);
    }

    .grid-row.is-alt {
      background: var(--row-alt);
    }

    .grid-row.is-header {
      background: var(--header-row-bg);
    }

    .row-num {
      position: sticky;
      left: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      padding-right: 9px;
      background: var(--bg-grid);
      border-right: 1px solid var(--line-strong);
      font-family: var(--font-mono);
      font-size: 10px;
      font-variant-numeric: tabular-nums;
      color: var(--faint);
      cursor: default;
      user-select: none;
    }

    .grid-row.is-alt .row-num {
      background: var(--row-alt);
    }

    .grid-row.is-header .row-num {
      background: var(--header-row-bg);
      color: var(--accent-strong);
      font-weight: 700;
    }

    .cell {
      position: relative;
      min-width: 0;
      border-right: 1px solid var(--line);
    }

    .cell:hover {
      background: var(--cell-hover);
    }

    .cell.is-selected {
      z-index: 2;
      background: var(--cell-selected);
      box-shadow: inset 0 0 0 2px var(--accent);
    }

    .cell input {
      width: 100%;
      height: 100%;
      margin: 0;
      border: 0;
      outline: none;
      background: transparent;
      padding: 0 9px;
      font-family: var(--font-mono);
      font-size: 11.5px;
      line-height: 1;
      color: var(--ink-soft);
      text-overflow: clip;
    }

    .grid-row.is-header .cell input {
      color: var(--ink);
      font-weight: 600;
    }

    .cell.is-selected input {
      color: var(--ink);
    }

    .cell input::selection {
      background: var(--selection-bg);
      color: var(--selection-ink);
    }
  `,
})
export class CsvGridComponent {
  protected readonly doc = inject(DocumentService);
  protected readonly settings = inject(SettingsService);
  protected readonly colLetter = columnLetter;

  private readonly destroyRef = inject(DestroyRef);
  private readonly viewport = viewChild<ElementRef<HTMLDivElement>>('viewport');

  private readonly scrollTop = signal(0);
  private readonly viewportHeight = signal(420);

  protected readonly columns = computed(() =>
    Array.from({ length: this.doc.colCount() }, (_, index) => index),
  );

  protected readonly template = computed(() => {
    return `${ROW_NUMBER_WIDTH}px repeat(${this.doc.colCount()}, minmax(${COLUMN_WIDTH}px, 1fr))`;
  });

  protected readonly totalWidth = computed(() => ROW_NUMBER_WIDTH + this.doc.colCount() * COLUMN_WIDTH);

  private readonly startRow = computed(() =>
    Math.max(0, Math.floor((this.scrollTop() - HEADER_HEIGHT) / ROW_HEIGHT) - OVERSCAN),
  );

  protected readonly visibleRows = computed(() => {
    const start = this.startRow();
    const visibleCount = Math.ceil(this.viewportHeight() / ROW_HEIGHT) + OVERSCAN * 2;
    const end = Math.min(this.doc.rowCount() - 1, start + visibleCount);
    const rows: number[] = [];
    for (let row = start; row <= end; row += 1) {
      rows.push(row);
    }
    return rows;
  });

  protected readonly topPad = computed(() => this.startRow() * ROW_HEIGHT);

  protected readonly bottomPad = computed(() => {
    const last = this.visibleRows().at(-1) ?? 0;
    return Math.max(0, (this.doc.rowCount() - 1 - last) * ROW_HEIGHT);
  });

  constructor() {
    afterNextRender(() => {
      const element = this.viewport()?.nativeElement;
      if (!element) {
        return;
      }

      this.viewportHeight.set(element.clientHeight);
      const observer = new ResizeObserver(() => {
        this.viewportHeight.set(element.clientHeight);
      });
      observer.observe(element);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });

    effect(() => {
      const token = this.doc.documentToken();
      if (token === 0) {
        return;
      }

      window.setTimeout(() => {
        const element = this.viewport()?.nativeElement;
        if (element) {
          element.scrollTop = 0;
          element.scrollLeft = 0;
          this.scrollTop.set(0);
        }
        const selection = this.doc.selection();
        this.focusCell(selection?.row ?? 0, selection?.col ?? 0);
      }, 30);
    });

    effect(() => {
      const tick = this.doc.focusTick();
      if (tick === 0) {
        return;
      }

      window.setTimeout(() => {
        const selection = this.doc.selection();
        if (selection) {
          this.focusCell(selection.row, selection.col);
        }
      }, 30);
    });
  }

  protected isHeaderRow(row: number): boolean {
    return this.settings.settings().headerRow && row === 0;
  }

  protected isSelected(row: number, col: number): boolean {
    const selection = this.doc.selection();
    return selection?.row === row && selection.col === col;
  }

  protected onScroll(event: Event): void {
    this.scrollTop.set((event.target as HTMLElement).scrollTop);
  }

  protected onCellFocus(row: number, col: number): void {
    this.doc.beginCellEdit(row, col);
    this.doc.selection.set({ row, col });
  }

  protected onCellInput(row: number, col: number, event: Event): void {
    this.doc.setCell(row, col, (event.target as HTMLInputElement).value);
  }

  protected onCellKeydown(row: number, col: number, event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
      return;
    }

    const input = event.target as HTMLInputElement;

    switch (event.key) {
      case 'Enter': {
        event.preventDefault();
        this.moveVertical(row, col, event.shiftKey ? -1 : 1);
        return;
      }
      case 'Tab': {
        event.preventDefault();
        this.moveHorizontal(row, col, event.shiftKey ? -1 : 1);
        return;
      }
      case 'ArrowDown': {
        event.preventDefault();
        this.focusCell(Math.min(row + 1, this.doc.rowCount() - 1), col);
        return;
      }
      case 'ArrowUp': {
        event.preventDefault();
        this.focusCell(Math.max(row - 1, 0), col);
        return;
      }
      case 'Escape': {
        event.preventDefault();
        this.doc.revertCellEdit(row, col);
        return;
      }
      case 'Delete': {
        if (input.selectionStart === input.selectionEnd) {
          event.preventDefault();
          this.doc.setCell(row, col, '');
        }
        return;
      }
      default:
        return;
    }
  }

  protected onCellPaste(row: number, col: number, event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (!text || !/[\t\r\n]/.test(text)) {
      return;
    }

    event.preventDefault();
    const block = parseCsv(text, { separator: '\t', quote: '"' });
    this.doc.pasteBlock(row, col, block);
    this.focusCell(row, col);
  }

  protected focusCell(row: number, col: number): void {
    const targetRow = Math.min(Math.max(row, 0), this.doc.rowCount() - 1);
    const targetCol = Math.min(Math.max(col, 0), this.doc.colCount() - 1);
    this.doc.selection.set({ row: targetRow, col: targetCol });

    const element = this.viewport()?.nativeElement;
    if (!element) {
      return;
    }

    this.ensureRowVisible(element, targetRow);
    this.ensureColumnVisible(element, targetCol);

    const cell = `input[data-cell="${targetRow}:${targetCol}"]`;
    const tryFocus = (attempt: number) => {
      const input = element.querySelector<HTMLInputElement>(cell);
      if (input) {
        input.focus({ preventScroll: true });
        input.select();
        input.scrollLeft = 0;
        window.requestAnimationFrame(() => {
          input.scrollLeft = 0;
        });
        return;
      }
      if (attempt < 4) {
        window.requestAnimationFrame(() => tryFocus(attempt + 1));
      }
    };

    window.requestAnimationFrame(() => tryFocus(0));
  }

  private moveVertical(row: number, col: number, delta: number): void {
    const target = row + delta;
    if (target < 0) {
      this.focusCell(0, col);
      return;
    }
    if (target >= this.doc.rowCount()) {
      this.doc.appendRow();
    }
    this.focusCell(target, col);
  }

  private moveHorizontal(row: number, col: number, delta: number): void {
    let nextRow = row;
    let nextCol = col + delta;

    if (nextCol >= this.doc.colCount()) {
      nextCol = 0;
      nextRow += 1;
      if (nextRow >= this.doc.rowCount()) {
        this.doc.appendRow();
      }
    } else if (nextCol < 0) {
      nextCol = this.doc.colCount() - 1;
      nextRow -= 1;
      if (nextRow < 0) {
        nextRow = 0;
      }
    }

    this.focusCell(nextRow, nextCol);
  }

  private ensureRowVisible(element: HTMLDivElement, row: number): void {
    const rowTop = HEADER_HEIGHT + row * ROW_HEIGHT;
    const rowBottom = rowTop + ROW_HEIGHT;
    const visibleTop = element.scrollTop + HEADER_HEIGHT;
    const visibleBottom = element.scrollTop + element.clientHeight;

    if (rowTop < visibleTop) {
      element.scrollTop = Math.max(0, rowTop - HEADER_HEIGHT);
    } else if (rowBottom > visibleBottom) {
      element.scrollTop = rowBottom - element.clientHeight;
    }

    if (element.scrollTop !== this.scrollTop()) {
      this.scrollTop.set(element.scrollTop);
    }
  }

  private ensureColumnVisible(element: HTMLDivElement, col: number): void {
    const columnLeft = ROW_NUMBER_WIDTH + col * COLUMN_WIDTH;
    const columnRight = columnLeft + COLUMN_WIDTH;
    const visibleLeft = element.scrollLeft + ROW_NUMBER_WIDTH;
    const visibleRight = element.scrollLeft + element.clientWidth;

    if (columnLeft < visibleLeft) {
      element.scrollLeft = Math.max(0, columnLeft - ROW_NUMBER_WIDTH);
    } else if (columnRight > visibleRight) {
      element.scrollLeft = columnRight - element.clientWidth;
    }
  }
}
