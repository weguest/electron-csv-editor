import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AppSettings, LineEnding, ThemePreference, isValidQuote } from '../core/settings';
import { separatorLabel } from '../core/csv';
import { DocumentService } from '../core/services/document.service';
import { SettingsService } from '../core/services/settings.service';
import { IconComponent } from '../shared/icon.component';

const SEPARATOR_PRESETS = [',', ';', '\t', '|'];

@Component({
  selector: 'app-settings-dialog',
  imports: [IconComponent],
  template: `
    <dialog
      #dialog
      class="app-dialog settings-dialog"
      aria-labelledby="settings-title"
      (cancel)="onCancel($event)"
      (click)="onBackdropClick($event)"
    >
      <div class="dialog-inner">
        <header class="dialog-head">
          <div>
            <p class="eyebrow">Preferências</p>
            <h2 id="settings-title">Configurações</h2>
          </div>
          <button type="button" class="icon-btn" (click)="close.emit()" aria-label="Fechar configurações">
            <app-icon name="close" [size]="17" />
          </button>
        </header>

        <div class="dialog-body">
          <section class="section">
            <div class="section-head">
              <h3>Separador global</h3>
              <p>Usado para interpretar e gravar todos os arquivos CSV.</p>
            </div>

            <div class="preset-row">
              <button
                type="button"
                class="preset"
                [class.active]="draft().separator === ','"
                (click)="setSeparator(',')"
              >
                <span class="preset-glyph">,</span>
                <span class="preset-label">Vírgula</span>
              </button>
              <button
                type="button"
                class="preset"
                [class.active]="draft().separator === ';'"
                (click)="setSeparator(';')"
              >
                <span class="preset-glyph">;</span>
                <span class="preset-label">Ponto e vírgula</span>
              </button>
              <button
                type="button"
                class="preset"
                [class.active]="draft().separator === '\t'"
                (click)="setSeparator('\t')"
              >
                <span class="preset-glyph">↹</span>
                <span class="preset-label">Tabulação</span>
              </button>
              <button
                type="button"
                class="preset"
                [class.active]="draft().separator === '|'"
                (click)="setSeparator('|')"
              >
                <span class="preset-glyph">|</span>
                <span class="preset-label">Pipe</span>
              </button>
              <button
                type="button"
                class="preset"
                [class.active]="isCustom()"
                (click)="enableCustom()"
              >
                <span class="preset-glyph preset-glyph-text">Aa</span>
                <span class="preset-label">Personalizado</span>
              </button>
            </div>

            <div class="custom-row">
              <label class="field">
                <span class="field-label">Caractere</span>
                <input
                  #customInput
                  type="text"
                  class="text-input mono"
                  maxlength="1"
                  [value]="isCustom() ? draft().separator : ''"
                  [disabled]="!isCustom()"
                  (input)="onCustomInput($event)"
                  placeholder="ex.: ^"
                  aria-label="Separador personalizado"
                />
              </label>
              <button
                type="button"
                class="btn btn-ghost detect-btn"
                [disabled]="!doc.hasDocument()"
                (click)="detect()"
                [title]="doc.hasDocument() ? 'Analisar o arquivo aberto' : 'Abra um arquivo para detectar'"
              >
                Detectar do arquivo
              </button>
            </div>

            @if (detectNote()) {
              <p class="hint hint-accent">{{ detectNote() }}</p>
            }
            @if (error()) {
              <p class="hint hint-error">{{ error() }}</p>
            }

            <label class="inline-check">
              <input
                type="checkbox"
                [checked]="draft().autoDetectSeparator"
                (change)="toggleAutoDetect($event)"
              />
              <span>Detectar o separador automaticamente ao abrir arquivos</span>
            </label>
          </section>

          <section class="section">
            <div class="section-head">
              <h3>Formato do arquivo</h3>
              <p>Detalhes usados na gravação.</p>
            </div>

            <div class="option-grid">
              <div class="option">
                <span class="option-label">Aspas</span>
                <div class="mini-segmented">
                  <button
                    type="button"
                    [class.active]="draft().quote === quoteDouble"
                    (click)="setQuoteDouble()"
                    title="Aspas duplas (recomendado)"
                  >
                    "
                  </button>
                  <button
                    type="button"
                    [class.active]="draft().quote === quoteSingle"
                    (click)="setQuoteSingle()"
                    title="Aspas simples"
                  >
                    '
                  </button>
                </div>
              </div>

              <div class="option">
                <span class="option-label">Fim de linha</span>
                <div class="mini-segmented wide">
                  <button
                    type="button"
                    [class.active]="draft().eol === '\n'"
                    (click)="setEol('\n')"
                  >
                    LF
                  </button>
                  <button
                    type="button"
                    [class.active]="draft().eol === '\r\n'"
                    (click)="setEol('\r\n')"
                  >
                    CRLF
                  </button>
                </div>
              </div>
            </div>

            <label class="check">
              <input type="checkbox" [checked]="draft().bom" (change)="toggleBom($event)" />
              <span class="check-copy">
                <span>Incluir BOM UTF-8 ao salvar</span>
                <small>Ajuda o Excel a reconhecer acentos.</small>
              </span>
            </label>

            <label class="check">
              <input
                type="checkbox"
                [checked]="draft().headerRow"
                (change)="toggleHeaderRow($event)"
              />
              <span class="check-copy">
                <span>Primeira linha é cabeçalho</span>
                <small>Destaca a primeira linha como cabeçalho da tabela.</small>
              </span>
            </label>
          </section>

          <section class="section">
            <div class="section-head">
              <h3>Aparência</h3>
              <p>O tema do sistema acompanha o Windows automaticamente.</p>
            </div>

            <div class="theme-row">
              <button
                type="button"
                class="theme-option"
                [class.active]="draft().theme === 'system'"
                (click)="setTheme('system')"
              >
                <app-icon name="monitor" [size]="16" />
                Sistema
              </button>
              <button
                type="button"
                class="theme-option"
                [class.active]="draft().theme === 'light'"
                (click)="setTheme('light')"
              >
                <app-icon name="sun" [size]="16" />
                Claro
              </button>
              <button
                type="button"
                class="theme-option"
                [class.active]="draft().theme === 'dark'"
                (click)="setTheme('dark')"
              >
                <app-icon name="moon" [size]="16" />
                Escuro
              </button>
            </div>
          </section>
        </div>

        <footer class="dialog-foot">
          <span class="foot-note">Preferências salvas neste computador.</span>
          <div class="foot-actions">
            <button type="button" class="btn btn-ghost" (click)="close.emit()">Cancelar</button>
            <button type="button" class="btn btn-primary" (click)="submit()">Aplicar</button>
          </div>
        </footer>
      </div>
    </dialog>
  `,
  styles: `
    .settings-dialog {
      width: min(620px, calc(100vw - 40px));
    }

    .dialog-inner {
      display: flex;
      flex-direction: column;
      max-height: min(92vh, 800px);
    }

    .dialog-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 20px 12px;
      border-bottom: 1px solid var(--line);
    }

    .eyebrow {
      margin: 0 0 3px;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: var(--accent-strong);
    }

    h2 {
      margin: 0;
      font-size: 17px;
      font-weight: 650;
      letter-spacing: -0.02em;
      color: var(--ink);
    }

    .dialog-body {
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      padding: 2px 20px 4px;
      scrollbar-width: thin;
    }

    .section {
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding: 13px 0;
      border-bottom: 1px solid var(--line);
    }

    .section:last-child {
      border-bottom: 0;
    }

    .section-head h3 {
      margin: 0;
      font-size: 12.5px;
      font-weight: 650;
      color: var(--ink);
    }

    .section-head p {
      margin: 3px 0 0;
      font-size: 11.5px;
      line-height: 1.45;
      color: var(--muted);
    }

    .preset-row {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
    }

    .preset {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      padding: 9px 6px 8px;
      border: 1px solid var(--line);
      border-radius: 9px;
      background: var(--panel);
      color: var(--ink-soft);
      cursor: pointer;
      transition:
        border-color 120ms ease,
        background 120ms ease;
    }

    .preset:hover {
      border-color: var(--line-strong);
      background: var(--hover);
    }

    .preset.active {
      border-color: var(--accent);
      background: var(--accent-soft);
      box-shadow: inset 0 0 0 1px var(--accent);
    }

    .preset-glyph {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 22px;
      font-family: var(--font-mono);
      font-size: 16px;
      font-weight: 700;
      line-height: 1;
      color: var(--ink);
    }

    .preset-glyph-text {
      font-size: 11px;
      letter-spacing: 0.02em;
    }

    .preset.active .preset-glyph {
      color: var(--accent-strong);
    }

    .preset-label {
      font-size: 9.5px;
      font-weight: 550;
      line-height: 1.2;
      text-align: center;
      color: var(--muted);
      white-space: nowrap;
    }

    .custom-row {
      display: flex;
      align-items: flex-end;
      gap: 10px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 88px;
    }

    .field-label {
      font-size: 9.5px;
      font-weight: 650;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--faint);
    }

    .text-input {
      height: 30px;
      border: 1px solid var(--line-strong);
      border-radius: 7px;
      background: var(--panel-2);
      color: var(--ink);
      padding: 0 9px;
      font-size: 13px;
      outline: none;
    }

    .text-input:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }

    .text-input:disabled {
      opacity: 0.45;
    }

    .detect-btn {
      margin-left: auto;
    }

    .hint {
      margin: 0;
      font-size: 11px;
      line-height: 1.4;
      padding: 6px 9px;
      border-radius: 6px;
    }

    .hint-accent {
      background: var(--accent-soft);
      color: var(--accent-strong);
    }

    .hint-error {
      background: var(--danger-soft);
      color: var(--danger);
    }

    .inline-check {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11.5px;
      color: var(--muted);
      cursor: pointer;
      user-select: none;
    }

    .inline-check input {
      width: 14px;
      height: 14px;
      margin: 0;
      accent-color: var(--accent);
      cursor: pointer;
    }

    .option-grid {
      display: flex;
      align-items: flex-end;
      gap: 22px;
      flex-wrap: wrap;
    }

    .option {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .option-label {
      font-size: 9.5px;
      font-weight: 650;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--faint);
    }

    .mini-segmented {
      display: inline-flex;
      padding: 2px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--panel);
    }

    .mini-segmented button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      height: 26px;
      padding: 0 9px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--muted);
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .mini-segmented button:hover {
      color: var(--ink);
    }

    .mini-segmented button.active {
      background: var(--panel-2);
      color: var(--ink);
      box-shadow:
        0 1px 2px rgba(0, 0, 0, 0.08),
        inset 0 0 0 1px var(--line-strong);
    }

    .mini-segmented.wide button {
      min-width: 50px;
      font-family: var(--font-ui);
      font-size: 11px;
      letter-spacing: 0.03em;
    }

    .check {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 8px 10px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--panel);
      cursor: pointer;
    }

    .check:hover {
      border-color: var(--line-strong);
    }

    .check input {
      margin: 2px 0 0;
      width: 14px;
      height: 14px;
      accent-color: var(--accent);
      cursor: pointer;
      flex: none;
    }

    .check-copy {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .check-copy span {
      font-size: 12px;
      font-weight: 550;
      color: var(--ink);
    }

    .check-copy small {
      font-size: 10.5px;
      color: var(--muted);
      line-height: 1.35;
    }

    .theme-row {
      display: flex;
      gap: 6px;
    }

    .theme-option {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 32px;
      padding: 0 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--panel);
      color: var(--ink-soft);
      font-size: 11.5px;
      font-weight: 550;
      cursor: pointer;
    }

    .theme-option:hover {
      border-color: var(--line-strong);
      background: var(--hover);
    }

    .theme-option.active {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--accent-strong);
    }

    .dialog-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 20px;
      border-top: 1px solid var(--line);
      background: var(--panel);
      border-radius: 0 0 14px 14px;
    }

    .foot-note {
      font-size: 10.5px;
      color: var(--faint);
    }

    .foot-actions {
      display: flex;
      gap: 8px;
    }

    @media (max-width: 560px) {
      .preset-row {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .foot-note {
        display: none;
      }

      .custom-row {
        flex-wrap: wrap;
      }
    }
  `,
})
export class SettingsDialogComponent {
  protected readonly settingsService = inject(SettingsService);
  protected readonly doc = inject(DocumentService);

  readonly close = output<void>();
  readonly apply = output<AppSettings>();

  protected readonly draft = signal<AppSettings>({ ...this.settingsService.settings() });
  protected readonly detectNote = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly isCustom = computed(() => !SEPARATOR_PRESETS.includes(this.draft().separator));
  protected readonly quoteDouble = '"';
  protected readonly quoteSingle = "'";

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly customInputRef = viewChild<ElementRef<HTMLInputElement>>('customInput');

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialogRef()?.nativeElement;
      if (dialog && !dialog.open) {
        dialog.showModal();
      }
    });
  }

  protected setSeparator(separator: string): void {
    this.error.set(null);
    this.detectNote.set(null);
    this.draft.update((draft) => ({ ...draft, separator }));
  }

  protected enableCustom(): void {
    if (this.isCustom()) {
      this.customInputRef()?.nativeElement.focus();
      return;
    }
    this.setSeparator('');
    window.setTimeout(() => {
      const input = this.customInputRef()?.nativeElement;
      input?.focus();
      input?.select();
    });
  }

  protected onCustomInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.error.set(null);
    this.draft.update((draft) => ({ ...draft, separator: value }));
  }

  protected setQuoteDouble(): void {
    this.setQuote('"');
  }

  protected setQuoteSingle(): void {
    this.setQuote("'");
  }

  private setQuote(quote: string): void {
    this.error.set(null);
    this.draft.update((draft) => ({ ...draft, quote }));
  }

  protected setEol(eol: LineEnding): void {
    this.draft.update((draft) => ({ ...draft, eol }));
  }

  protected setTheme(theme: ThemePreference): void {
    this.draft.update((draft) => ({ ...draft, theme }));
  }

  protected toggleBom(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.draft.update((draft) => ({ ...draft, bom: checked }));
  }

  protected toggleAutoDetect(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.draft.update((draft) => ({ ...draft, autoDetectSeparator: checked }));
  }

  protected toggleHeaderRow(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.draft.update((draft) => ({ ...draft, headerRow: checked }));
  }

  protected detect(): void {
    if (!this.doc.hasDocument()) {
      return;
    }

    const detected = this.doc.detectSeparator();
    this.draft.update((draft) => ({ ...draft, separator: detected }));
    this.error.set(null);
    this.detectNote.set(
      detected === this.settingsService.settings().separator
        ? `O separador atual já parece correto: ${separatorLabel(detected)}.`
        : `Detectado no arquivo: ${separatorLabel(detected)}.`,
    );
  }

  protected submit(): void {
    const draft = this.draft();

    if (draft.separator.length !== 1 || draft.separator === '\n' || draft.separator === '\r') {
      this.error.set('Informe exatamente um caractere para o separador.');
      return;
    }

    if (!isValidQuote(draft.quote, draft.separator)) {
      this.error.set('Escolha um caractere de aspas diferente do separador.');
      return;
    }

    this.error.set(null);
    this.apply.emit(draft);
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close.emit();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close.emit();
    }
  }
}
