import { Component, inject, output } from '@angular/core';
import { separatorShortLabel } from '../core/csv';
import { DocumentService } from '../core/services/document.service';
import { SettingsService } from '../core/services/settings.service';
import { IconComponent } from '../shared/icon.component';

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
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="saveAs.emit()"
          title="Salvar como (Ctrl+Shift+S)"
          aria-label="Salvar como"
        >
          <app-icon name="saveAs" [size]="15" />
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

      <div class="group structure">
        <span class="group-label">Linha</span>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="insertRow('above')"
          title="Inserir linha acima da selecionada"
          aria-label="Inserir linha acima"
        >
          <app-icon name="rowAbove" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="insertRow('below')"
          title="Inserir linha abaixo da selecionada"
          aria-label="Inserir linha abaixo"
        >
          <app-icon name="rowBelow" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="duplicateRow()"
          title="Duplicar linha selecionada (Ctrl+D)"
          aria-label="Duplicar linha"
        >
          <app-icon name="rowDuplicate" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="copySelectedRow()"
          title="Copiar seleção para colar no Excel (Ctrl+Shift+C)"
          aria-label="Copiar seleção"
        >
          <app-icon name="clipboard" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn danger-hover"
          [disabled]="!doc.hasDocument() || doc.rowCount() <= 1"
          (click)="deleteRow()"
          title="Excluir linha selecionada"
          aria-label="Excluir linha"
        >
          <app-icon name="rowDelete" [size]="16" />
        </button>
      </div>

      <div class="group structure">
        <span class="group-label">Coluna</span>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="insertColumn('left')"
          title="Inserir coluna à esquerda da selecionada"
          aria-label="Inserir coluna à esquerda"
        >
          <app-icon name="colLeft" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn"
          [disabled]="!doc.hasDocument()"
          (click)="insertColumn('right')"
          title="Inserir coluna à direita da selecionada"
          aria-label="Inserir coluna à direita"
        >
          <app-icon name="colRight" [size]="16" />
        </button>
        <button
          type="button"
          class="icon-btn danger-hover"
          [disabled]="!doc.hasDocument() || doc.colCount() <= 1"
          (click)="deleteColumn()"
          title="Excluir coluna selecionada"
          aria-label="Excluir coluna"
        >
          <app-icon name="colDelete" [size]="16" />
        </button>
      </div>

      <span class="spacer"></span>

      <button
        type="button"
        class="separator-chip"
        (click)="openSettings.emit()"
        title="Configurar o separador global"
      >
        <span class="chip-label">Separador</span>
        <span class="chip-value">{{ separatorShortLabel(settings.settings().separator) }}</span>
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      flex: none;
    }

    .toolbar {
      display: flex;
      align-items: center;
      gap: 6px;
      height: 50px;
      padding: 0 12px;
      background: var(--panel);
      border-bottom: 1px solid var(--line);
      overflow-x: auto;
      scrollbar-width: none;
    }

    .toolbar::-webkit-scrollbar {
      display: none;
    }

    .group {
      display: flex;
      align-items: center;
      gap: 3px;
      flex: none;
    }

    .structure {
      gap: 1px;
    }

    .group-label {
      margin: 0 5px 0 3px;
      font-size: 9.5px;
      font-weight: 650;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--faint);
      white-space: nowrap;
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
      min-width: 8px;
    }

    .danger-hover:hover:not(:disabled) {
      color: var(--danger);
      background: var(--danger-soft);
    }

    .separator-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 28px;
      padding: 0 9px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: var(--panel-2);
      cursor: pointer;
      flex: none;
      max-width: 190px;
    }

    .separator-chip:hover {
      border-color: var(--line-strong);
      background: var(--hover);
    }

    .chip-label {
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--muted);
    }

    .chip-value {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 22px;
      height: 18px;
      padding: 0 5px;
      border-radius: 5px;
      background: var(--accent-soft);
      color: var(--accent-strong);
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 700;
      line-height: 1;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    @media (max-width: 1080px) {
      .group-label {
        display: none;
      }

      .btn-label {
        display: none;
      }

      .btn {
        padding: 0 8px;
      }
    }
  `,
})
export class ToolbarComponent {
  protected readonly doc = inject(DocumentService);
  protected readonly settings = inject(SettingsService);

  protected readonly separatorShortLabel = separatorShortLabel;

  readonly newFile = output<void>();
  readonly openFile = output<void>();
  readonly save = output<void>();
  readonly saveAs = output<void>();
  readonly openSettings = output<void>();
  readonly copySelection = output<void>();

  protected insertRow(where: 'above' | 'below'): void {
    const selection = this.doc.selection();
    const row = selection?.row ?? 0;
    const col = selection?.col ?? 0;
    const at = where === 'above' ? row : row + 1;
    this.doc.insertRow(at);
    this.doc.focusPosition(at, col);
  }

  protected duplicateRow(): void {
    const row = this.doc.selection()?.row ?? 0;
    this.doc.duplicateRow(row);
  }

  protected copySelectedRow(): void {
    this.copySelection.emit();
  }

  protected insertColumn(where: 'left' | 'right'): void {
    const selection = this.doc.selection();
    const col = selection?.col ?? 0;
    const at = where === 'left' ? col : col + 1;
    this.doc.insertColumn(at);
    this.doc.focusPosition(selection?.row ?? 0, at);
  }

  protected deleteRow(): void {
    const selection = this.doc.selection();
    const row = selection?.row ?? 0;
    const col = selection?.col ?? 0;
    if (this.doc.deleteRow(row)) {
      this.doc.focusPosition(Math.min(row, this.doc.rowCount() - 1), col);
    }
  }

  protected deleteColumn(): void {
    const selection = this.doc.selection();
    const col = selection?.col ?? 0;
    const row = selection?.row ?? 0;
    if (this.doc.deleteColumn(col)) {
      this.doc.focusPosition(row, Math.min(col, this.doc.colCount() - 1));
    }
  }
}
