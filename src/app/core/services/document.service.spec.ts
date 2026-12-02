import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DocumentService } from './document.service';

describe('DocumentService', () => {
  let doc: DocumentService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    doc = TestBed.inject(DocumentService);
    doc.createNew();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('duplica a linha selecionada e move a seleção', () => {
    doc.setCell(0, 0, 'A');
    doc.setCell(0, 1, 'B');
    doc.commitCellEdit();
    doc.select(0, 1);

    expect(doc.duplicateRow(0)).toBe(true);

    expect(doc.rowCount()).toBe(2);
    expect(doc.matrix()[1]).toEqual(['A', 'B', '', '', '']);
    expect(doc.selection()).toEqual({ row: 1, col: 1 });
    expect(doc.dirty()).toBe(true);
  });

  it('desfaz e refaz a duplicação', () => {
    doc.setCell(0, 0, 'x');
    doc.commitCellEdit();
    doc.duplicateRow(0);

    doc.undo();
    expect(doc.rowCount()).toBe(1);
    expect(doc.matrix()[0]?.[0]).toBe('x');

    doc.redo();
    expect(doc.rowCount()).toBe(2);
    expect(doc.matrix()[1]?.[0]).toBe('x');
  });

  it('ignora índices inválidos', () => {
    expect(doc.duplicateRow(5)).toBe(false);
    expect(doc.rowCount()).toBe(1);
  });
});
