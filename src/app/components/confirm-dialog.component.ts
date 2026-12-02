import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ConfirmService } from '../core/services/confirm.service';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog
      #dialog
      class="app-dialog confirm-dialog"
      aria-labelledby="confirm-title"
      (cancel)="onCancel($event)"
      (click)="onBackdropClick($event)"
    >
      @if (confirm.state(); as state) {
        <div [class]="'confirm-body tone-' + (state.tone ?? 'default')">
          <div class="confirm-head">
            <span class="confirm-symbol" aria-hidden="true">
              @if (state.tone === 'danger') {
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M4 7h16" />
                  <path d="M9 7V4h6v3" />
                  <path d="M6 7l1 13h10l1-13" />
                  <path d="M10 11v5M14 11v5" />
                </svg>
              } @else {
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v6M12 7.5h.01" />
                </svg>
              }
            </span>
            <h2 id="confirm-title">{{ state.title }}</h2>
          </div>

          <p class="confirm-message">{{ state.message }}</p>
          @if (state.detail) {
            <p class="confirm-detail">{{ state.detail }}</p>
          }

          <footer class="confirm-actions">
            <button type="button" class="btn btn-ghost" (click)="confirm.resolve('cancel')">
              {{ state.cancelLabel }}
            </button>
            @if (state.alternativeLabel) {
              <button type="button" class="btn btn-ghost" (click)="confirm.resolve('alternative')">
                {{ state.alternativeLabel }}
              </button>
            }
            <button
              type="button"
              class="btn"
              [class.btn-danger]="state.tone === 'danger'"
              [class.btn-primary]="state.tone !== 'danger'"
              (click)="confirm.resolve('confirm')"
            >
              {{ state.confirmLabel }}
            </button>
          </footer>
        </div>
      }
    </dialog>
  `,
  styles: `
    .confirm-dialog {
      width: min(460px, calc(100vw - 40px));
    }

    .confirm-body {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .confirm-head {
      display: flex;
      align-items: center;
      gap: 11px;
      margin-bottom: 2px;
    }

    .confirm-symbol {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      flex: none;
      border-radius: 9px;
      background: var(--info-soft);
      color: var(--info);
    }

    .tone-danger .confirm-symbol {
      background: var(--danger-soft);
      color: var(--danger);
    }

    h2 {
      margin: 0;
      font-size: 15px;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: var(--ink);
    }

    .confirm-message {
      margin: 0;
      font-size: 13px;
      line-height: 1.55;
      color: var(--ink-soft);
    }

    .confirm-detail {
      margin: 0;
      padding: 10px 12px;
      border-radius: 8px;
      background: var(--panel);
      border: 1px solid var(--line);
      font-size: 12px;
      line-height: 1.55;
      color: var(--muted);
    }

    .confirm-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 10px;
      flex-wrap: wrap;
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly confirm = inject(ConfirmService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const state = this.confirm.state();
      const element = this.dialogRef()?.nativeElement;
      if (!element) {
        return;
      }

      if (state && !element.open) {
        element.showModal();
        window.setTimeout(() => {
          element.querySelector<HTMLButtonElement>('.btn-primary, .btn-danger')?.focus();
        });
      } else if (!state && element.open) {
        element.close();
      }
    });
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.confirm.resolve('cancel');
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.confirm.resolve('cancel');
    }
  }
}
