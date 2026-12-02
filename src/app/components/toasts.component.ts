import { Component, inject } from '@angular/core';
import { IconComponent } from '../shared/icon.component';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-toasts',
  imports: [IconComponent],
  template: `
    <div class="toast-stack" aria-live="polite" aria-atomic="false">
      @for (toast of toasts.messages(); track toast.id) {
        <div [class]="'toast tone-' + toast.tone" role="status">
          <span class="toast-icon">
            @switch (toast.tone) {
              @case ('success') {
                <app-icon name="check" [size]="15" />
              }
              @case ('error') {
                <app-icon name="alert" [size]="15" />
              }
              @default {
                <app-icon name="info" [size]="15" />
              }
            }
          </span>
          <div class="toast-copy">
            <strong>{{ toast.title }}</strong>
            @if (toast.message) {
              <span>{{ toast.message }}</span>
            }
          </div>
          <button class="toast-close" type="button" aria-label="Fechar aviso" (click)="toasts.dismiss(toast.id)">
            <app-icon name="close" [size]="13" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      pointer-events: none;
    }

    .toast-stack {
      position: fixed;
      right: 18px;
      bottom: 44px;
      z-index: 300;
      display: flex;
      flex-direction: column-reverse;
      gap: 8px;
      width: min(360px, calc(100vw - 36px));
      pointer-events: none;
    }

    .toast {
      pointer-events: auto;
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 11px 12px;
      border-radius: 11px;
      border: 1px solid var(--line-strong);
      background: var(--panel-2);
      box-shadow: var(--shadow-lg);
      animation: toast-in 180ms ease-out;
    }

    @keyframes toast-in {
      from {
        opacity: 0;
        transform: translateY(6px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .toast-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      flex: none;
      border-radius: 7px;
      background: var(--accent-soft);
      color: var(--accent-strong);
    }

    .tone-error .toast-icon {
      background: var(--danger-soft);
      color: var(--danger);
    }

    .tone-info .toast-icon {
      background: var(--info-soft);
      color: var(--info);
    }

    .toast-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
      padding-top: 1px;
    }

    .toast-copy strong {
      font-size: 12.5px;
      font-weight: 650;
      color: var(--ink);
    }

    .toast-copy span {
      font-size: 11.5px;
      line-height: 1.45;
      color: var(--muted);
      overflow-wrap: anywhere;
    }

    .toast-close {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--faint);
      cursor: pointer;
    }

    .toast-close:hover {
      background: var(--hover);
      color: var(--ink);
    }
  `,
})
export class ToastsComponent {
  protected readonly toasts = inject(ToastService);
}
