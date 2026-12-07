import {
  Component,
  HostListener,
  inject,
  output,
  signal,
} from '@angular/core';
import { DocumentService } from '../core/services/document.service';
import { IconComponent } from '../shared/icon.component';

type ToolbarMenu = 'row' | 'column';

@Component({
  selector: 'app-toolbar',
  imports: [IconComponent],
  template: `
    <div class="toolbar" role="toolbar" aria-label="Ferramentas do editor">
      <div class="group">
        <button type="button" class="btn btn-ghost" (click)="newFile.emit()" title="Novo documento (Ctrl+N)">
          <app-icon name="filePlus" [size]="15" />
          <span class="btn-label">Novo</span>
        </button>
        <button type="button" class="btn btn-ghost" (click)="openFile.emit()" title="Abrir CSV (Ctrl+O)">
          <app-icon name="folder" [size]="15" />
          <span class="btn-label">Abrir</span>
        </button>
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="!doc.hasDocument()"
          (click)="save.emit()"
          title="Salvar (Ctrl+S)"
        >
          <app-icon name="save" [size]="15" />
          <span class="btn-label">Salvar</span>
        </button>
        <button
          type="button"
          class="btn btn-ghost"
          [disabled]="!doc.hasDocument()"
          (click)="saveAs.emit()"
          title="Salvar como (Ctrl+Shift+S)"
        >
          <app-icon name="saveAs" [size]="15" />
          <span class="btn-label secondary-label">Salvar como</span>
        </button>
      </div>

      <span class="divider" aria-hidden="true"></span>

      <div class="group">
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.canUndo()"
          (click)="doc.undo()"
          title="Desfazer (Ctrl+Z)"
          aria-label="Desfazer"
        >
          <app-icon name="undo" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.canRedo()"
          (click)="doc.redo()"
          title="Refazer (Ctrl+Y)"
          aria-label="Refazer"
        >
          <app-icon name="redo" [size]="16" />
        </button>
      </div>

      <span class="divider" aria-hidden="true"></span>

      <button
        type="button"
        class="btn btn-ghost"
        [disabled]="!doc.hasDocument()"
        (click)="copySelection.emit()"
        title="Copiar seleção para o Excel (Ctrl+C ou Ctrl+Shift+C)"
      >
        <app-icon name="clipboard" [size]="15" />
        <span class="btn-label copy-label">Copiar</span>
      </button>

      <span class="divider" aria-hidden="true"></span>

      <div class="group structure">
        <div class="menu-wrap">
          <button
            type="button"
            class="btn btn-ghost menu-trigger"
            [disabled]="!doc.hasDocument()"
            (click)="toggleMenu('row')"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenu() === 'row'"
            title="Ações de linha"
          >
            <app-icon name="rows" [size]="15" />
            <span class="btn-label">Linha</span>
            <app-icon name="chevronDown" [size]="11" class="chevron" />
          </button>

          @if (openMenu() === 'row') {
            <div class="menu-layer" (click)="closeMenu()"></div>
            <div
              class="toolbar-menu"
              role="menu"
              aria-label="Ações de linha"
              (keydown)="onMenuKeydown($event)"
            >
              <button type="button" role="menuitem" (click)="duplicateRow()">
                <app-icon name="rowDuplicate" [size]="15" />
                <span>Duplicar linha</span>
                <kbd>Ctrl+D</kbd>
              </button>

              <div class="menu-sep" role="separator"></div>

              <button type="button" role="menuitem" (click)="insertRow('above')">
                <app-icon name="rowAbove" [size]="15" />
                <span>Inserir linha acima</span>
              </button>
              <button type="button" role="menuitem" (click)="insertRow('below')">
                <app-icon name="rowBelow" [size]="15" />
                <span>Inserir linha abaixo</span>
              </button>

              <div class="menu-sep" role="separator"></div>

              <button
                type="button"
                role="menuitem"
                class="is-danger"
                [disabled]="doc.rowCount() <= 1"
                (click)="deleteRow()"
              >
                <app-icon name="rowDelete" [size]="15" />
                <span>Excluir linha</span>
              </button>
            </div>
          }
        </div>

        <div class="menu-wrap">
          <button
            type="button"
            class="btn btn-ghost menu-trigger"
            [disabled]="!doc.hasDocument()"
            (click)="toggleMenu('column')"
            aria-haspopup="menu"
            [attr.aria-expanded]="openMenu() === 'column'"
            title="Ações de coluna"
          >
            <app-icon name="columns" [size]="15" />
            <span class="btn-label">Coluna</span>
            <app-icon name="chevronDown" [size]="11" class="chevron" />
          </button>

          @if (openMenu() === 'column') {
            <div class="menu-layer" (click)="closeMenu()"></div>
            <div
              class="toolbar-menu align-right"
              role="menu"
              aria-label="Ações de coluna"
              (keydown)="onMenuKeydown($event)"
            >
              <button type="button" role="menuitem" (click)="insertColumn('left')">
                <app-icon name="colLeft" [size]="15" />
                <span>Inserir coluna à esquerda</span>
              </button>
              <button type="button" role="menuitem" (click)="insertColumn('right')">
                <app-icon name="colRight" [size]="15" />
                <span>Inserir coluna à direita</span>
              </button>

              <div class="menu-sep" role="separator"></div>

              <button
                type="button"
                role="menuitem"
                class="is-danger"
                [disabled]="doc.colCount() <= 1"
                (click)="deleteColumn()"
              >
                <app-icon name="colDelete" [size]="15" />
                <span>Excluir coluna</span>
              </button>
            </div>
          }
        </div>
      </div>

      <span class="spacer"></span>

      <button
        type="button"
        class="icon-btn"
        [disabled]="!doc.hasDocument()"
        (click)="find.emit()"
        title="Localizar (Ctrl+F)"
        aria-label="Localizar"
      >
        <app-icon name="search" [size]="16" />
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      flex: none;
    }

    .toolbar {
      position: relative;
      z-index: 30;
      display: flex;
      align-items: center;
      gap: 6px;
      height: 52px;
      padding: 0 12px;
      background: var(--panel);
      border-bottom: 1px solid var(--line);
    }

    .group {
      display: flex;
      align-items: center;
      gap: 3px;
      flex: none;
    }

    .structure {
      gap: 4px;
    }

    .divider {
      width: 1px;
      height: 20px;
      margin: 0 5px;
      background: var(--line);
      flex: none;
    }

    .spacer {
      flex: 1;
      min-width: 4px;
    }

    .menu-wrap {
      position: relative;
      display: flex;
      align-items: center;
      height: 100%;
    }

    .menu-trigger {
      gap: 6px;
    }

    .chevron {
      color: var(--faint);
      margin-left: 1px;
    }

    .menu-trigger[aria-expanded='true'] {
      background: var(--hover);
      border-color: var(--line-strong);
      color: var(--ink);
    }

    .menu-layer {
      position: fixed;
      inset: 0;
      z-index: 70;
    }

    .toolbar-menu {
      position: absolute;
      top: calc(100% + 6px);
      left: 0;
      z-index: 71;
      width: 232px;
      padding: 5px;
      border: 1px solid var(--line-strong);
      border-radius: 10px;
      background: var(--panel-2);
      box-shadow: var(--shadow-lg);
      animation: toolbar-menu-in 120ms ease-out;
      transform-origin: top left;
    }

    .toolbar-menu.align-right {
      left: auto;
      right: 0;
      transform-origin: top right;
    }

    @keyframes toolbar-menu-in {
      from {
        opacity: 0;
        transform: translateY(-3px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .toolbar-menu button[role='menuitem'] {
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

    .toolbar-menu button[role='menuitem'] span {
      flex: 1;
    }

    .toolbar-menu button[role='menuitem']:hover,
    .toolbar-menu button[role='menuitem']:focus {
      background: var(--hover);
      color: var(--ink);
      outline: none;
    }

    .toolbar-menu button[role='menuitem'] kbd {
      padding: 1px 5px;
      border: 1px solid var(--line);
      border-radius: 4px;
      background: var(--panel);
      color: var(--faint);
      font-family: var(--font-mono);
      font-size: 9px;
      font-weight: 500;
    }

    .toolbar-menu button[role='menuitem'].is-danger {
      color: var(--danger);
    }

    .toolbar-menu button[role='menuitem'].is-danger:hover,
    .toolbar-menu button[role='menuitem'].is-danger:focus {
      background: var(--danger-soft);
      color: var(--danger);
    }

    .toolbar-menu button[role='menuitem']:disabled {
      opacity: 0.4;
      background: transparent;
      color: var(--muted);
      cursor: default;
    }

    .menu-sep {
      height: 1px;
      margin: 4px 2px;
      background: var(--line);
    }
  `,
})
export class ToolbarComponent {
  protected readonly doc = inject(DocumentService);

  readonly newFile = output<void>();
  readonly openFile = output<void>();
  readonly save = output<void>();
  readonly saveAs = output<void>();
  readonly copySelection = output<void>();
  readonly find = output<void>();

  protected readonly openMenu = signal<ToolbarMenu | null>(null);

  protected toggleMenu(menu: ToolbarMenu): void {
    if (!this.doc.hasDocument()) {
      return;
    }

    if (this.openMenu() === menu) {
      this.closeMenu();
      return;
    }

    this.openMenu.set(menu);

    window.setTimeout(() => {
      document
        .querySelector<HTMLButtonElement>(
          '.toolbar-menu button[role="menuitem"]:not(:disabled)',
        )
        ?.focus();
    });
  }

  protected closeMenu(): void {
    this.openMenu.set(null);
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (!this.openMenu()) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeMenu();
    }
  }

  protected onMenuKeydown(event: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      return;
    }

    const items = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)',
      ),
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

  protected insertRow(where: 'above' | 'below'): void {
    const selection = this.doc.selection();
    const row = selection?.row ?? 0;
    const col = selection?.col ?? 0;
    const at = where === 'above' ? row : row + 1;

    this.closeMenu();
    this.doc.insertRow(at);
    this.doc.focusPosition(at, col);
  }

  protected duplicateRow(): void {
    const row = this.doc.selection()?.row ?? 0;
    this.closeMenu();
    this.doc.duplicateRow(row);
  }

  protected deleteRow(): void {
    const selection = this.doc.selection();
    const row = selection?.row ?? 0;
    const col = selection?.col ?? 0;

    this.closeMenu();
    if (this.doc.deleteRow(row)) {
      this.doc.focusPosition(Math.min(row, this.doc.rowCount() - 1), col);
    }
  }

  protected insertColumn(where: 'left' | 'right'): void {
    const selection = this.doc.selection();
    const row = selection?.row ?? 0;
    const col = selection?.col ?? 0;
    const at = where === 'left' ? col : col + 1;

    this.closeMenu();
    this.doc.insertColumn(at);
    this.doc.focusPosition(row, at);
  }

  protected deleteColumn(): void {
    const selection = this.doc.selection();
    const row = selection?.row ?? 0;
    const col = selection?.col ?? 0;

    this.closeMenu();
    if (this.doc.deleteColumn(col)) {
      this.doc.focusPosition(row, Math.min(col, this.doc.colCount() - 1));
    }
  }
}
