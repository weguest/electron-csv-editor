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

  it('seleciona um intervalo e devolve a matriz para copiar', () => {
    doc.insertRow(1);
    doc.setCell(0, 0, 'a');
    doc.setCell(0, 1, 'b');
    doc.setCell(1, 0, 'c');
    doc.setCell(1, 1, 'd');
    doc.commitCellEdit();

    doc.select(0, 0);
    doc.extendSelectionTo(1, 1);

    expect(doc.selectionRange()).toEqual({
      startRow: 0,
      startCol: 0,
      endRow: 1,
      endCol: 1,
    });
    expect(doc.selectedCellCount()).toBe(4);
    expect(doc.selectedRangeValues()).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);

    doc.select(0, 0);
    expect(doc.selectedCellCount()).toBe(1);
    expect(doc.selectedRangeValues()).toEqual([['a']]);
  });

  it('ao abrir um arquivo com cabeçalho seleciona a primeira linha de dados', () => {
    doc.loadFile({ name: 'teste.csv', filePath: null, content: 'id,nome\n1,Ana\n' });
    expect(doc.selection()).toEqual({ row: 1, col: 0 });
  });

  it('aplica várias alterações de célula como um único passo de undo', () => {
    doc.setCell(0, 0, 'a');
    doc.setCell(0, 1, 'b');
    doc.commitCellEdit();

    const count = doc.applyCellChanges([
      { row: 0, col: 0, value: 'A' },
      { row: 0, col: 1, value: 'B' },
      { row: 0, col: 0, value: 'A' },
    ]);

    expect(count).toBe(2);
    expect(doc.matrix()[0]).toEqual(['A', 'B', '', '', '']);
    expect(doc.dirty()).toBe(true);

    doc.undo();
    expect(doc.matrix()[0]).toEqual(['a', 'b', '', '', '']);

    doc.redo();
    expect(doc.matrix()[0]).toEqual(['A', 'B', '', '', '']);
  });
});
