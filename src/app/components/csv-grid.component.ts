import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  afterNextRender,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { columnLetter, parseCsv } from '../core/csv';
import { DocumentService } from '../core/services/document.service';
import { SearchService } from '../core/services/search.service';
import { SettingsService } from '../core/services/settings.service';
import { CellValueDirective } from '../shared/cell-value.directive';
import { IconComponent } from '../shared/icon.component';

const ROW_HEIGHT = 30;
const HEADER_HEIGHT = 44;
const ROW_NUMBER_WIDTH = 54;
const COLUMN_WIDTH = 180;
const OVERSCAN = 6;

interface RowMenuState {
  row: number;
  x: number;
  y: number;
}

@Component({
  selector: 'app-csv-grid',
  imports: [CellValueDirective, IconComponent],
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
            </div>
          }
        </div>

        <div class="spacer" [style.height.px]="topPad()"></div>

        @for (row of visibleRows(); track row) {
          <div
            class="grid-row"
            [class.is-alt]="row % 2 === 1"
            [class.is-header]="isHeaderRow(row)"
            [class.is-active]="isActiveRow(row)"
            [style.grid-template-columns]="template()"
          >
            <div
              class="row-num"
              [title]="(isHeaderRow(row) ? 'Linha de cabeçalho' : 'Linha ' + (row + 1)) + ' — botão direito para opções'"
              (click)="focusCell(row, 0)"
              (contextmenu)="onRowContextMenu(row, $event)"
            >
              <button
                type="button"
                class="row-options"
                (click)="openRowMenuFromButton(row, $event)"
                [attr.aria-label]="'Opções da linha ' + (row + 1)"
                aria-haspopup="menu"
                [attr.aria-expanded]="rowMenu()?.row === row"
              >
                <app-icon name="more" [size]="14" />
              </button>
              <span class="row-index">{{ row + 1 }}</span>
            </div>

            @for (col of columns(); track col) {
              <div
                class="cell"
                [class.is-selected]="isSelected(row, col)"
                [class.is-in-range]="isInSelection(row, col)"
                [class.is-search-hit]="isSearchHit(row, col)"
                [class.is-search-active]="isSearchActive(row, col)"
                (mouseenter)="onCellMouseEnter(row, col, $event)"
              >
                <input
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  autocapitalize="off"
                  [attr.data-cell]="row + ':' + col"
                  [attr.aria-label]="'Linha ' + (row + 1) + ', coluna ' + colLetter(col)"
                  [appCellValue]="doc.matrix()[row]?.[col] ?? ''"
                  (mousedown)="onCellMouseDown(row, col, $event)"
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

    @if (rowMenu(); as menu) {
      <div
        class="row-menu-layer"
        (click)="closeRowMenu()"
        (contextmenu)="onRowMenuLayerContext($event)"
      >
        <div
          #rowMenuPanel
          class="row-menu"
          role="menu"
          [attr.aria-label]="'Opções da linha ' + (menu.row + 1)"
          [style.left.px]="menu.x"
          [style.top.px]="menu.y"
          (click)="$event.stopPropagation()"
          (keydown)="onRowMenuKeydown($event)"
        >
          <div class="row-menu-head">
            <span>Linha {{ menu.row + 1 }}</span>
            @if (isHeaderRow(menu.row)) {
              <span class="row-menu-tag">cabeçalho</span>
            }
          </div>

          <button type="button" role="menuitem" (click)="copyFromMenu()">
            <app-icon name="clipboard" [size]="15" />
            <span>Copiar linha</span>
          </button>

          <div class="row-menu-sep" role="separator"></div>

          <button type="button" role="menuitem" (click)="duplicateFromMenu()">
            <app-icon name="rowDuplicate" [size]="15" />
            <span>Duplicar linha</span>
            <kbd>Ctrl+D</kbd>
          </button>
          <button type="button" role="menuitem" (click)="insertFromMenu('above')">
            <app-icon name="rowAbove" [size]="15" />
            <span>Adicionar linha acima</span>
          </button>
          <button type="button" role="menuitem" (click)="insertFromMenu('below')">
            <app-icon name="rowBelow" [size]="15" />
            <span>Adicionar linha abaixo</span>
          </button>

          <div class="row-menu-sep" role="separator"></div>

          <button
            type="button"
            role="menuitem"
            class="is-danger"
            [disabled]="doc.rowCount() <= 1"
            (click)="deleteFromMenu()"
          >
            <app-icon name="rowDelete" [size]="15" />
            <span>Excluir linha</span>
          </button>
        </div>
      </div>
    }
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
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: var(--faint);
      line-height: 1;
    }

    .col-head.is-active .col-letter {
      color: var(--accent-strong);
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

    .grid-row.is-active {
      background: var(--row-active);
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

    .grid-row.is-active .row-num {
      background: var(--row-active);
      color: var(--accent-strong);
    }

    .grid-row.is-active .row-num::before {
      content: '';
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: 0;
      width: 2px;
      border-radius: 0 2px 2px 0;
      background: var(--accent);
    }

    .row-options {
      position: absolute;
      top: 4px;
      left: 3px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 22px;
      padding: 0;
      border: 0;
      border-radius: 4px;
      background: transparent;
      color: var(--faint);
      opacity: 0;
      cursor: pointer;
      transition:
        opacity 100ms ease,
        background 100ms ease,
        color 100ms ease;
    }

    .grid-row:hover .row-options,
    .grid-row.is-active .row-options,
    .row-options:focus-visible {
      opacity: 1;
    }

    .grid-row.is-active .row-options {
      opacity: 0.72;
    }

    .grid-row.is-active .row-options:hover,
    .grid-row.is-active .row-options:focus-visible {
      opacity: 1;
    }

    .row-options:hover {
      background: var(--hover);
      color: var(--ink);
    }

    .row-index {
      pointer-events: none;
    }

    .cell {
      position: relative;
      min-width: 0;
      border-right: 1px solid var(--line);
    }

    .cell:hover {
      background: var(--cell-hover);
    }

    .cell.is-in-range {
      background: var(--range-bg);
    }

    .cell.is-selected {
      z-index: 2;
      background: var(--cell-selected);
      box-shadow: inset 0 0 0 2px var(--accent);
    }

    .cell.is-search-hit {
      background: var(--search-hit-bg);
    }

    .cell.is-search-active {
      z-index: 3;
      background: var(--search-active-bg);
      box-shadow: inset 0 0 0 2px var(--search-border);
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

    .row-menu-layer {
      position: fixed;
      inset: 0;
      z-index: 240;
    }

    .row-menu {
      position: fixed;
      width: 244px;
      padding: 5px;
      border: 1px solid var(--line-strong);
      border-radius: 10px;
      background: var(--panel-2);
      box-shadow: var(--shadow-lg);
      animation: row-menu-in 120ms ease-out;
      transform-origin: top left;
    }

    @keyframes row-menu-in {
      from {
        opacity: 0;
        transform: translateY(-3px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .row-menu-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 5px 8px 7px;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--faint);
    }

    .row-menu-tag {
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--accent-soft);
      color: var(--accent-strong);
      font-size: 8px;
      letter-spacing: 0.06em;
    }

    .row-menu button[role='menuitem'] {
      display: flex;
      align-items: center;
      gap: 9px;
      width: 100%;
      height: 32px;
      padding: 0 8px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--ink-soft);
      font-size: 12px;
      font-weight: 500;
      text-align: left;
      cursor: pointer;
    }

    .row-menu button[role='menuitem'] span {
      flex: 1;
    }

    .row-menu button[role='menuitem']:hover,
    .row-menu button[role='menuitem']:focus,
    .row-menu button[role='menuitem']:focus-visible {
      background: var(--hover);
      color: var(--ink);
      outline: none;
    }

    .row-menu button[role='menuitem'] kbd {
      padding: 1px 5px;
      border: 1px solid var(--line);
      border-radius: 4px;
      background: var(--panel);
      color: var(--faint);
      font-family: var(--font-mono);
      font-size: 9px;
      font-weight: 500;
    }

    .row-menu button[role='menuitem'].is-danger {
      color: var(--danger);
    }

    .row-menu button[role='menuitem'].is-danger:hover,
    .row-menu button[role='menuitem'].is-danger:focus,
    .row-menu button[role='menuitem'].is-danger:focus-visible {
      background: var(--danger-soft);
      color: var(--danger);
    }

    .row-menu button[role='menuitem']:disabled {
      opacity: 0.4;
      background: transparent;
      color: var(--muted);
      cursor: default;
    }

    .row-menu-sep {
      height: 1px;
      margin: 4px 2px;
      background: var(--line);
    }
  `,
})
export class CsvGridComponent {
  protected readonly doc = inject(DocumentService);
  protected readonly settings = inject(SettingsService);
  protected readonly search = inject(SearchService);
  protected readonly colLetter = columnLetter;

  private readonly destroyRef = inject(DestroyRef);
  private readonly viewport = viewChild<ElementRef<HTMLDivElement>>('viewport');
  private readonly rowMenuPanel = viewChild<ElementRef<HTMLDivElement>>('rowMenuPanel');

  protected readonly rowMenu = signal<RowMenuState | null>(null);
  readonly copyRow = output<number>();

  private readonly scrollTop = signal(0);
  private readonly viewportHeight = signal(420);
  private dragSelecting = false;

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

      this.closeRowMenu();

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

      this.closeRowMenu();

      window.setTimeout(() => {
        const selection = this.doc.selection();
        if (selection) {
          this.focusCell(selection.row, selection.col);
        }
      }, 30);
    });

    effect(() => {
      const match = this.search.activeMatch();
      if (!match || !this.search.open()) {
        return;
      }

      this.doc.select(match.row, match.col);

      const element = this.viewport()?.nativeElement;
      if (!element) {
        return;
      }

      this.ensureRowVisible(element, match.row);
      this.ensureColumnVisible(element, match.col);
      this.scrollTop.set(element.scrollTop);
    });
  }

  protected isHeaderRow(row: number): boolean {
    return this.settings.settings().headerRow && row === 0;
  }

  protected isSelected(row: number, col: number): boolean {
    const selection = this.doc.selection();
    return selection?.row === row && selection.col === col;
  }

  protected isActiveRow(row: number): boolean {
    return this.doc.selection()?.row === row;
  }

  protected isInSelection(row: number, col: number): boolean {
    const range = this.doc.selectionRange();
    return (
      !!range &&
      row >= range.startRow &&
      row <= range.endRow &&
      col >= range.startCol &&
      col <= range.endCol
    );
  }

  protected isSearchHit(row: number, col: number): boolean {
    return this.search.open() && this.search.hitKeys().has(`${row}:${col}`);
  }

  protected isSearchActive(row: number, col: number): boolean {
    return this.search.open() && this.search.activeKey() === `${row}:${col}`;
  }

  protected onCellMouseDown(row: number, col: number, event: MouseEvent): void {
    if (event.button !== 0) {
      return;
    }

    if (event.shiftKey) {
      event.preventDefault();
      this.doc.extendSelectionTo(row, col);
      this.dragSelecting = false;
      return;
    }

    this.doc.select(row, col);
    this.dragSelecting = true;
  }

  protected onCellMouseEnter(row: number, col: number, event: MouseEvent): void {
    if (!this.dragSelecting || (event.buttons & 1) === 0) {
      return;
    }

    this.doc.extendSelectionTo(row, col);

    const active = document.activeElement;
    if (active instanceof HTMLInputElement) {
      active.setSelectionRange(active.value.length, active.value.length);
    }
  }

  @HostListener('document:mouseup')
  protected onDocumentMouseUp(): void {
    this.dragSelecting = false;
  }

  @HostListener('window:blur')
  protected onWindowBlur(): void {
    this.dragSelecting = false;
  }

  protected onRowContextMenu(row: number, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.openRowMenuAt(row, event.clientX, event.clientY);
  }

  protected openRowMenuFromButton(row: number, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const rowNumber = (event.currentTarget as HTMLElement).closest('.row-num');
    const rect = rowNumber?.getBoundingClientRect();
    if (rect) {
      this.openRowMenuAt(row, rect.right + 6, rect.top);
    } else {
      this.openRowMenuAt(row, event.clientX, event.clientY);
    }
  }

  protected closeRowMenu(): void {
    this.rowMenu.set(null);
  }

  protected onRowMenuLayerContext(event: MouseEvent): void {
    event.preventDefault();
    this.closeRowMenu();
  }

  protected onRowMenuKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeRowMenu();
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }

    const panel = event.currentTarget as HTMLElement;
    const items = Array.from(
      panel.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)'),
    );

    if (items.length === 0) {
      return;
    }

    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = 0;

    if (event.key === 'End') {
      next = items.length - 1;
    } else if (event.key === 'ArrowUp') {
      next = current <= 0 ? items.length - 1 : current - 1;
    } else if (event.key === 'ArrowDown') {
      next = current < 0 || current >= items.length - 1 ? 0 : current + 1;
    }

    items[next]?.focus();
  }

  protected duplicateFromMenu(): void {
    const menu = this.rowMenu();
    if (!menu) {
      return;
    }

    this.closeRowMenu();
    this.doc.duplicateRow(menu.row);
  }

  protected copyFromMenu(): void {
    const menu = this.rowMenu();
    if (!menu) {
      return;
    }

    this.closeRowMenu();
    this.copyRow.emit(menu.row);
  }

  protected insertFromMenu(where: 'above' | 'below'): void {
    const menu = this.rowMenu();
    if (!menu) {
      return;
    }

    const col = this.doc.selection()?.col ?? 0;
    const at = where === 'above' ? menu.row : menu.row + 1;
    this.closeRowMenu();
    this.doc.insertRow(at);
    this.doc.focusPosition(at, col);
  }

  protected deleteFromMenu(): void {
    const menu = this.rowMenu();
    if (!menu) {
      return;
    }

    const col = this.doc.selection()?.col ?? 0;
    this.closeRowMenu();

    if (this.doc.deleteRow(menu.row)) {
      this.doc.focusPosition(Math.min(menu.row, this.doc.rowCount() - 1), col);
    }
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (!this.rowMenu()) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeRowMenu();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
      this.closeRowMenu();
    }
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    if (this.rowMenu()) {
      this.closeRowMenu();
    }
  }

  private openRowMenuAt(row: number, x: number, y: number): void {
    this.doc.commitCellEdit();

    const col = Math.min(this.doc.selection()?.col ?? 0, this.doc.colCount() - 1);
    this.doc.select(row, col);

    const width = 244;
    const height = 260;
    const margin = 8;
    const left = Math.min(Math.max(margin, x), window.innerWidth - width - margin);
    const top = Math.min(Math.max(margin, y), window.innerHeight - height - margin);

    this.rowMenu.set({ row, x: left, y: top });

    window.setTimeout(() => {
      this.rowMenuPanel()
        ?.nativeElement.querySelector<HTMLButtonElement>(
          'button[role="menuitem"]:not(:disabled)',
        )
        ?.focus();
    });
  }

  protected onScroll(event: Event): void {
    this.scrollTop.set((event.target as HTMLElement).scrollTop);
    if (this.rowMenu()) {
      this.closeRowMenu();
    }
  }

  protected onCellFocus(row: number, col: number): void {
    this.doc.beginCellEdit(row, col);
    this.doc.select(row, col);
  }

  protected onCellInput(row: number, col: number, event: Event): void {
    this.doc.setCell(row, col, (event.target as HTMLInputElement).value);
  }

  protected onCellKeydown(row: number, col: number, event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
      return;
    }

    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      const rect = (event.target as HTMLElement).getBoundingClientRect();
      this.openRowMenuAt(row, rect.left + 8, rect.bottom);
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
    this.doc.select(targetRow, targetCol);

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
