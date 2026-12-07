import { Component, computed, input } from '@angular/core';

const ICONS = {
  filePlus: [
    'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z',
    'M14 3v5h5',
    'M12 12v5',
    'M9.5 14.5h5',
  ],
  folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  save: [
    'M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z',
    'M8 3v5h7V3',
    'M8 13h8v8H8z',
  ],
  saveAs: ['M12 3v11', 'M7 9l5 5 5-5', 'M4 21h16'],
  undo: ['M9 14 4 9l5-5', 'M4 9h9a7 7 0 0 1 0 14h-3'],
  redo: ['M15 14l5-5-5-5', 'M20 9h-9a7 7 0 0 0 0 14h3'],
  sliders: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 4v6', 'M9 14v6'],
  rowAbove: ['M4 5h16', 'M12 10v9', 'M8 14h8'],
  rowBelow: ['M4 19h16', 'M12 5v9', 'M8 9.5h8'],
  rowDuplicate: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  rowDelete: [
    'M4 7h16',
    'M9 7V4h6v3',
    'M6 7l1 13h10l1-13',
    'M10 11v5',
    'M14 11v5',
  ],
  colLeft: ['M5 4v16', 'M10 12h9', 'M14.5 8v8'],
  colRight: ['M19 4v16', 'M5 12h9', 'M9.5 8v8'],
  colDelete: [
    'M4 7h16',
    'M9 7V4h6v3',
    'M6 7l1 13h10l1-13',
    'M10 11v5',
    'M14 11v5',
  ],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  check: ['M20 6 9 17l-5-5'],
  alert: ['M12 3 2.8 20h18.4z', 'M12 9v5', 'M12 17.5h.01'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v6', 'M12 7.5h.01'],
  sun: [
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    'M12 2v2',
    'M12 20v2',
    'M4.9 4.9l1.4 1.4',
    'M17.7 17.7l1.4 1.4',
    'M2 12h2',
    'M20 12h2',
    'M4.9 19.1l1.4-1.4',
    'M17.7 6.3l1.4-1.4',
  ],
  moon: ['M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z'],
  monitor: ['M3 5h18v11H3z', 'M8 21h8', 'M12 16v5'],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 20h16'],
  more: ['M12 5v.01', 'M12 12v.01', 'M12 19v.01'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'],
  chevronUp: ['M6 15l6-6 6 6'],
  swap: ['M7 4v12', 'M3 8l4-4 4 4', 'M17 20V8', 'M13 16l4 4 4-4'],
  rows: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  columns: ['M7 4v16', 'M12 4v16', 'M17 4v16'],
  chevronDown: ['M6 9l6 6 6-6'],
  clipboard: [
    'M9 5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2',
    'M9 3h6v4H9z',
    'M9 13h6',
    'M9 17h4',
  ],
  file: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5'],
  keyboard: ['M3 6h18v12H3z', 'M7 10h.01', 'M11 10h.01', 'M15 10h.01', 'M19 10h.01', 'M7 14h10'],
} as const;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @for (path of paths(); track $index) {
        <path [attr.d]="path" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
    }
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(16);

  protected readonly paths = computed(() => ICONS[this.name()] as readonly string[]);
}
