import { Injectable, signal } from '@angular/core';

export type ConfirmResult = 'confirm' | 'alternative' | 'cancel';
export type ConfirmTone = 'default' | 'danger' | 'info';

export interface ConfirmOptions {
  title: string;
  message: string;
  detail?: string;
  confirmLabel: string;
  alternativeLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

export interface ConfirmState extends ConfirmOptions {
  resolve: (result: ConfirmResult) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly state = signal<ConfirmState | null>(null);

  ask(options: ConfirmOptions): Promise<ConfirmResult> {
    const current = this.state();
    if (current) {
      current.resolve('cancel');
    }

    return new Promise<ConfirmResult>((resolve) => {
      this.state.set({
        tone: 'default',
        cancelLabel: 'Cancelar',
        ...options,
        resolve,
      });
    });
  }

  resolve(result: ConfirmResult): void {
    const current = this.state();
    this.state.set(null);
    current?.resolve(result);
  }
}
