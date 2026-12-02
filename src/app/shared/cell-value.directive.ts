import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/**
 * Mantém o valor do <input> sincronizado com o modelo mesmo quando o Angular
 * não consegue perceber que o DOM mudou (por exemplo, ao desfazer uma edição).
 * A escrita só acontece quando o valor realmente difere, preservando o cursor.
 */
@Directive({ selector: 'input[appCellValue]' })
export class CellValueDirective {
  readonly appCellValue = input.required<string>();

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef);

  constructor() {
    effect(() => {
      const value = this.appCellValue();
      const input = this.element.nativeElement;
      if (input.value !== value) {
        input.value = value;
      }
    });
  }
}
