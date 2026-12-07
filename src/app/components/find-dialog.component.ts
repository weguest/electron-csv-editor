import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { DocumentService } from '../core/services/document.service';
import { SearchService } from '../core/services/search.service';
import { ToastService } from '../core/services/toast.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-find-dialog',
  imports: [IconComponent],
  template: `
    <dialog
      #dialog
      class="app-dialog find-dialog"
      aria-labelledby="find-title"
      (cancel)="onCancel($event)"
      (click)="onBackdrop($event)"
      (keydown)="onDialogKeydown($event)"
    >
      <div class="dialog-inner">
        <header class="find-head">
          <div class="head-copy">
            <h2 id="find-title">Localizar e substituir</h2>
            <div class="tabs" role="tablist" aria-label="Localizar ou substituir">
              <button
                type="button"
                role="tab"
                [class.active]="search.mode() === 'find'"
                [attr.aria-selected]="search.mode() === 'find'"
                (click)="setMode('find')"
              >
                Localizar
              </button>
              <button
                type="button"
                role="tab"
                [class.active]="search.mode() === 'replace'"
                [attr.aria-selected]="search.mode() === 'replace'"
                (click)="setMode('replace')"
              >
                Substituir
              </button>
            </div>
          </div>

          <button type="button" class="icon-btn" (click)="close()" aria-label="Fechar localizar">
            <app-icon name="close" [size]="17" />
          </button>
        </header>

        <div class="find-body">
          <div class="form-row">
            <div class="field-head">
              <label class="field-label" for="find-query">Localizar</label>
              <div class="results">
                <span class="match-count" [class.is-empty]="!search.query()">
                  {{ matchLabel() }}
                </span>
                <button
                  type="button"
                  class="icon-btn"
                  [disabled]="search.matches().length === 0"
                  (click)="search.previous()"
                  title="Resultado anterior (Shift+Enter)"
                  aria-label="Resultado anterior"
                >
                  <app-icon name="chevronUp" [size]="14" />
                </button>
                <button
                  type="button"
                  class="icon-btn"
                  [disabled]="search.matches().length === 0"
                  (click)="search.next()"
                  title="Próximo resultado (Enter)"
                  aria-label="Próximo resultado"
                >
                  <app-icon name="chevronDown" [size]="14" />
                </button>
              </div>
            </div>
            <div class="text-field">
              <app-icon name="search" [size]="14" />
              <input
                #findInput
                id="find-query"
                type="text"
                autocomplete="off"
                spellcheck="false"
                placeholder="Texto para localizar"
                [value]="search.query()"
                (input)="onQueryInput($event)"
                (keydown)="onFindKeydown($event)"
              />
            </div>
          </div>

          @if (search.mode() === 'replace') {
            <div class="form-row">
              <label class="field-label" for="find-replacement">Substituir por</label>
              <div class="text-field">
                <app-icon name="swap" [size]="14" />
                <input
                  #replaceInput
                  id="find-replacement"
                  type="text"
                  autocomplete="off"
                  spellcheck="false"
                  placeholder="Novo texto"
                  [value]="search.replacement()"
                  (input)="onReplacementInput($event)"
                  (keydown)="onReplaceKeydown($event)"
                />
              </div>
            </div>
          }

          <div class="options">
            <label class="check">
              <input
                type="checkbox"
                [checked]="search.matchCase()"
                (change)="search.setMatchCase(checked($event))"
              />
              <span>Diferenciar maiúsculas de minúsculas</span>
            </label>
            <label class="check">
              <input
                type="checkbox"
                [checked]="search.wholeCell()"
                (change)="search.setWholeCell(checked($event))"
              />
              <span>Célula inteira</span>
            </label>
          </div>
        </div>

        <footer class="find-foot">
          <span class="hint">Esc fecha a janela</span>

          <div class="foot-actions">
            @if (canUndo()) {
              <button
                type="button"
                class="btn btn-ghost"
                (click)="undo()"
                title="Desfazer a última alteração"
              >
                <app-icon name="undo" [size]="14" />
                Desfazer
              </button>
            }
            <button type="button" class="btn btn-ghost" (click)="close()">Fechar</button>

            @if (search.mode() === 'replace') {
              <button
                type="button"
                class="btn btn-ghost"
                [disabled]="!search.activeMatch()"
                (click)="replaceCurrent()"
              >
                Substituir
              </button>
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="search.matches().length === 0"
                (click)="replaceAll()"
              >
                Substituir tudo
              </button>
            } @else {
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="search.matches().length === 0"
                (click)="search.next()"
              >
                Próximo
              </button>
            }
          </div>
        </footer>
      </div>
    </dialog>
  `,
  styles: `
    .find-dialog {
      width: min(520px, calc(100vw - 40px));
    }

    .find-dialog::backdrop {
      background: rgba(8, 14, 10, 0.3);
      backdrop-filter: blur(1.5px);
    }

    .dialog-inner {
      display: flex;
      flex-direction: column;
      min-height: 300px;
    }

    .find-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 12px 0 18px;
      border-bottom: 1px solid var(--line);
    }

    .head-copy {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    h2 {
      margin: 0;
      font-size: 15px;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: var(--ink);
    }

    .tabs {
      display: flex;
      gap: 4px;
      margin-bottom: -1px;
    }

    .tabs button {
      height: 34px;
      padding: 0 9px;
      border: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--muted);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .tabs button:hover {
      color: var(--ink);
    }

    .tabs button.active {
      border-bottom-color: var(--accent);
      color: var(--accent-strong);
    }

    .find-head > .icon-btn {
      margin-top: 2px;
    }

    .find-body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 14px;
      padding: 16px 18px 14px;
    }

    .form-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .field-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-height: 24px;
    }

    .field-label {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--faint);
    }

    .results {
      display: flex;
      align-items: center;
      gap: 1px;
    }

    .results .icon-btn {
      width: 24px;
      height: 24px;
    }

    .text-field {
      display: flex;
      align-items: center;
      gap: 7px;
      flex: 1;
      min-width: 0;
      height: 34px;
      padding: 0 10px;
      border: 1px solid var(--line-strong);
      border-radius: 7px;
      background: var(--panel-2);
      color: var(--faint);
      transition:
        border-color 120ms ease,
        box-shadow 120ms ease;
    }

    .text-field:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--focus-ring);
      color: var(--accent-strong);
    }

    .text-field input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--ink);
      font-size: 13px;
    }

    .text-field input::placeholder {
      color: var(--faint);
    }

    .match-count {
      min-width: 78px;
      text-align: right;
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
    }

    .match-count.is-empty {
      color: var(--faint);
    }

    .options {
      display: flex;
      align-items: center;
      gap: 18px;
      flex-wrap: wrap;
    }

    .check {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      color: var(--muted);
      font-size: 11.5px;
      cursor: pointer;
      user-select: none;
    }

    .check input {
      width: 14px;
      height: 14px;
      margin: 0;
      accent-color: var(--accent);
      cursor: pointer;
    }

    .check:hover {
      color: var(--ink);
    }

    .find-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 18px;
      border-top: 1px solid var(--line);
      background: var(--panel);
      border-radius: 0 0 14px 14px;
    }

    .hint {
      font-size: 10px;
      color: var(--faint);
    }

    .foot-actions {
      display: flex;
      gap: 8px;
      flex: none;
    }
  `,
})
export class FindDialogComponent {
  protected readonly search = inject(SearchService);
  private readonly doc = inject(DocumentService);
  private readonly toast = inject(ToastService);

  protected readonly canUndo = this.doc.canUndo;

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly findInput = viewChild<ElementRef<HTMLInputElement>>('findInput');

  protected readonly matchLabel = computed(() => {
    if (!this.search.query()) {
      return '';
    }
    const total = this.search.matches().length;
    return total === 0 ? 'Nenhum resultado' : `${this.search.activePosition()} de ${total}`;
  });

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialogRef()?.nativeElement;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
      this.focusFind();
    });

    effect(() => {
      if (!this.search.open()) {
        return;
      }
      this.search.focusTick();
      window.setTimeout(() => this.focusFind(), 0);
    });
  }

  protected setMode(mode: 'find' | 'replace'): void {
    this.search.setMode(mode);
  }

  protected onQueryInput(event: Event): void {
    this.search.setQuery((event.target as HTMLInputElement).value);
  }

  protected onReplacementInput(event: Event): void {
    this.search.setReplacement((event.target as HTMLInputElement).value);
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected onFindKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) {
        this.search.previous();
      } else {
        this.search.next();
      }
    }
  }

  protected onReplaceKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter') {
      return;
    }

    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      this.replaceAll();
    } else {
      this.replaceCurrent();
    }
  }

  protected replaceCurrent(): void {
    const count = this.search.replaceCurrent();
    if (count > 0) {
      this.toast.success('Substituído', '1 célula atualizada.');
    }
  }

  protected replaceAll(): void {
    const count = this.search.replaceAll();
    if (count > 0) {
      this.toast.success('Substituições aplicadas', `${count} células atualizadas.`);
    } else {
      this.toast.info('Nenhuma substituição', 'Nada foi alterado.');
    }
  }

  protected undo(): void {
    this.doc.undo();
    this.focusFind();
  }

  protected onDialogKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  }

  protected close(): void {
    this.dialogRef()?.nativeElement.close();
    this.search.close();

    const selection = this.doc.selection();
    if (selection) {
      this.doc.focusPosition(selection.row, selection.col);
    }
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  private focusFind(): void {
    const input = this.findInput()?.nativeElement;
    if (input) {
      input.focus();
      input.select();
    }
  }
}
