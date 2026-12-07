import {
  Component,
  ElementRef,
  HostListener,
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
  selector: 'app-find-bar',
  imports: [IconComponent],
  template: `
    <section class="find-bar" aria-label="Localizar e substituir">
      <div class="find-row">
        <label class="field find-field">
          <app-icon name="search" [size]="14" />
          <input
            #findInput
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="Localizar no documento"
            aria-label="Localizar no documento"
            [value]="search.query()"
            (input)="onQueryInput($event)"
            (keydown)="onFindKeydown($event)"
          />
        </label>

        <span class="match-count" [class.is-empty]="!search.query()">
          {{ matchLabel() }}
        </span>

        <button
          type="button"
          class="icon-btn"
          [disabled]="search.matches().length === 0"
          (mousedown)="$event.preventDefault()"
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
          (mousedown)="$event.preventDefault()"
          (click)="search.next()"
          title="Próximo resultado (Enter)"
          aria-label="Próximo resultado"
        >
          <app-icon name="chevronDown" [size]="14" />
        </button>

        <span class="find-divider" aria-hidden="true"></span>

        <button
          type="button"
          class="toggle-btn"
          [class.active]="search.matchCase()"
          [attr.aria-pressed]="search.matchCase()"
          (mousedown)="$event.preventDefault()"
          (click)="search.setMatchCase(!search.matchCase())"
          title="Diferenciar maiúsculas de minúsculas"
        >
          Aa
        </button>
        <button
          type="button"
          class="toggle-btn"
          [class.active]="search.wholeCell()"
          [attr.aria-pressed]="search.wholeCell()"
          (mousedown)="$event.preventDefault()"
          (click)="search.setWholeCell(!search.wholeCell())"
          title="Localizar somente células com o texto exato"
        >
          Célula inteira
        </button>

        <span class="find-spacer"></span>

        <button
          type="button"
          class="btn btn-ghost replace-toggle"
          [class.is-active]="search.mode() === 'replace'"
          (mousedown)="$event.preventDefault()"
          (click)="search.toggleReplace()"
          title="Mostrar ou ocultar substituição (Ctrl+H)"
        >
          <app-icon name="swap" [size]="14" />
          <span>Substituir…</span>
        </button>

        <button
          type="button"
          class="icon-btn"
          (click)="close()"
          title="Fechar localizar (Esc)"
          aria-label="Fechar localizar"
        >
          <app-icon name="close" [size]="16" />
        </button>
      </div>

      @if (search.mode() === 'replace') {
        <div class="replace-row">
          <label class="field replace-field">
            <app-icon name="swap" [size]="14" />
            <input
              #replaceInput
              type="text"
              autocomplete="off"
              spellcheck="false"
              placeholder="Substituir por"
              aria-label="Substituir por"
              [value]="search.replacement()"
              (input)="onReplacementInput($event)"
              (keydown)="onReplaceKeydown($event)"
            />
          </label>

          <button
            type="button"
            class="btn btn-ghost"
            [disabled]="!search.activeMatch()"
            (mousedown)="$event.preventDefault()"
            (click)="replaceCurrent()"
          >
            Substituir
          </button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="search.matches().length === 0"
            (mousedown)="$event.preventDefault()"
            (click)="replaceAll()"
          >
            Substituir tudo
          </button>
        </div>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      flex: none;
    }

    .find-bar {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 7px 12px;
      background: var(--panel);
      border-bottom: 1px solid var(--line);
    }

    .find-row,
    .replace-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .field {
      display: flex;
      align-items: center;
      gap: 7px;
      height: 30px;
      padding: 0 9px;
      border: 1px solid var(--line-strong);
      border-radius: 7px;
      background: var(--panel-2);
      color: var(--faint);
      transition:
        border-color 120ms ease,
        box-shadow 120ms ease;
    }

    .field:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--focus-ring);
      color: var(--accent-strong);
    }

    .find-field,
    .replace-field {
      width: min(330px, 34vw);
      flex: none;
    }

    .field input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--ink);
      font-size: 12px;
    }

    .field input::placeholder {
      color: var(--faint);
    }

    .match-count {
      min-width: 94px;
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
    }

    .match-count.is-empty {
      color: var(--faint);
    }

    .find-divider {
      width: 1px;
      height: 18px;
      margin: 0 4px;
      background: var(--line);
    }

    .toggle-btn {
      height: 28px;
      padding: 0 8px;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: var(--muted);
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      white-space: nowrap;
      cursor: pointer;
    }

    .toggle-btn:hover {
      background: var(--hover);
      color: var(--ink);
    }

    .toggle-btn.active {
      border-color: color-mix(in srgb, var(--accent) 35%, var(--line));
      background: var(--accent-soft);
      color: var(--accent-strong);
    }

    .find-spacer {
      flex: 1;
      min-width: 6px;
    }

    .replace-toggle {
      height: 28px;
      font-size: 11px;
    }

    .replace-toggle.is-active {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent-strong);
    }

    .replace-row {
      padding-left: 0;
    }

    .replace-row .btn {
      height: 30px;
      font-size: 11.5px;
    }
  `,
})
export class FindBarComponent {
  protected readonly search = inject(SearchService);
  private readonly doc = inject(DocumentService);
  private readonly toast = inject(ToastService);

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

  protected onQueryInput(event: Event): void {
    this.search.setQuery((event.target as HTMLInputElement).value);
  }

  protected onReplacementInput(event: Event): void {
    this.search.setReplacement((event.target as HTMLInputElement).value);
  }

  protected onFindKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) {
        this.search.previous();
      } else {
        this.search.next();
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  protected onReplaceKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        this.replaceAll();
      } else {
        this.replaceCurrent();
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(event: KeyboardEvent): void {
    if (this.search.open() && event.key === 'Escape') {
      event.preventDefault();
      this.close();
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

  protected close(): void {
    this.search.close();
    const selection = this.doc.selection();
    if (selection) {
      this.doc.focusPosition(selection.row, selection.col);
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
