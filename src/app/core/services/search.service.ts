import { Injectable, computed, inject, signal } from '@angular/core';
import { DocumentService } from './document.service';

export type SearchMode = 'find' | 'replace';

export interface SearchHit {
  row: number;
  col: number;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable({ providedIn: 'root' })
export class SearchService {
  private readonly doc = inject(DocumentService);

  readonly open = signal(false);
  readonly mode = signal<SearchMode>('find');
  readonly query = signal('');
  readonly replacement = signal('');
  readonly matchCase = signal(false);
  readonly wholeCell = signal(false);
  readonly activeIndex = signal(0);
  readonly focusTick = signal(0);

  readonly matches = computed<SearchHit[]>(() => {
    const query = this.query();
    if (!query) {
      return [];
    }

    const matrix = this.doc.matrix();
    const caseSensitive = this.matchCase();
    const wholeCell = this.wholeCell();
    const needle = caseSensitive ? query : query.toLocaleLowerCase();
    const hits: SearchHit[] = [];

    for (let row = 0; row < matrix.length; row += 1) {
      const cells = matrix[row];
      for (let col = 0; col < cells.length; col += 1) {
        const value = cells[col] ?? '';
        const haystack = caseSensitive ? value : value.toLocaleLowerCase();
        const found = wholeCell ? haystack === needle : haystack.includes(needle);
        if (found) {
          hits.push({ row, col });
        }
      }
    }

    return hits;
  });

  readonly activeMatch = computed<SearchHit | null>(() => {
    const matches = this.matches();
    if (matches.length === 0) {
      return null;
    }
    return matches[Math.min(this.activeIndex(), matches.length - 1)] ?? null;
  });

  readonly activePosition = computed(() => {
    const length = this.matches().length;
    return length > 0 ? Math.min(this.activeIndex(), length - 1) + 1 : 0;
  });

  readonly hitKeys = computed(
    () => new Set(this.matches().map((hit) => `${hit.row}:${hit.col}`)),
  );

  readonly activeKey = computed(() => {
    const match = this.activeMatch();
    return match ? `${match.row}:${match.col}` : null;
  });

  openAt(mode: SearchMode = 'find'): void {
    if (!this.doc.hasDocument()) {
      return;
    }

    this.open.set(true);
    this.mode.set(mode);
    this.focusTick.update((tick) => tick + 1);
  }

  close(): void {
    this.open.set(false);
  }

  setMode(mode: SearchMode): void {
    this.mode.set(mode);
    this.focusTick.update((tick) => tick + 1);
  }

  toggleReplace(): void {
    this.setMode(this.mode() === 'replace' ? 'find' : 'replace');
  }

  setQuery(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
  }

  setReplacement(value: string): void {
    this.replacement.set(value);
  }

  setMatchCase(value: boolean): void {
    this.matchCase.set(value);
    this.activeIndex.set(0);
    this.focusTick.update((tick) => tick + 1);
  }

  setWholeCell(value: boolean): void {
    this.wholeCell.set(value);
    this.activeIndex.set(0);
    this.focusTick.update((tick) => tick + 1);
  }

  next(): void {
    const length = this.matches().length;
    if (length === 0) {
      return;
    }
    this.activeIndex.set((this.activeIndex() + 1) % length);
  }

  previous(): void {
    const length = this.matches().length;
    if (length === 0) {
      return;
    }
    this.activeIndex.set((this.activeIndex() - 1 + length) % length);
  }

  replaceCurrent(): number {
    const match = this.activeMatch();
    if (!match) {
      return 0;
    }

    const value = this.doc.matrix()[match.row]?.[match.col] ?? '';
    const next = this.replaceValue(value);
    if (next === value) {
      return 0;
    }

    return this.doc.applyCellChanges([{ ...match, value: next }]);
  }

  replaceAll(): number {
    const matches = this.matches();
    if (matches.length === 0) {
      return 0;
    }

    const matrix = this.doc.matrix();
    const changes = matches.map((match) => ({
      ...match,
      value: this.replaceValue(matrix[match.row]?.[match.col] ?? ''),
    }));

    const count = this.doc.applyCellChanges(changes);
    this.activeIndex.set(0);
    return count;
  }

  private replaceValue(value: string): string {
    const query = this.query();
    if (!query) {
      return value;
    }

    const replacement = this.replacement();

    if (this.wholeCell()) {
      const matches = this.matchCase()
        ? value === query
        : value.toLocaleLowerCase() === query.toLocaleLowerCase();
      return matches ? replacement : value;
    }

    if (this.matchCase()) {
      return value.split(query).join(replacement);
    }

    return value.replace(new RegExp(escapeRegExp(query), 'gi'), () => replacement);
  }
}
