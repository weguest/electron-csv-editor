import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DocumentService } from './document.service';
import { SearchService } from './search.service';

describe('SearchService', () => {
  let doc: DocumentService;
  let search: SearchService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    doc = TestBed.inject(DocumentService);
    search = TestBed.inject(SearchService);
    doc.createNew();
    doc.setCell(0, 0, 'Café');
    doc.setCell(0, 1, 'café com leite');
    doc.setCell(0, 2, 'Pão');
    doc.commitCellEdit();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('encontra por trecho sem diferenciar maiúsculas', () => {
    search.setQuery('café');
    expect(search.matches()).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);
    expect(search.activePosition()).toBe(1);

    search.next();
    expect(search.activePosition()).toBe(2);
    search.next();
    expect(search.activePosition()).toBe(1);
    search.previous();
    expect(search.activePosition()).toBe(2);
  });

  it('respeita maiúsculas e minúsculas', () => {
    search.setQuery('café');
    search.setMatchCase(true);
    expect(search.matches()).toEqual([{ row: 0, col: 1 }]);
  });

  it('encontra somente a célula inteira', () => {
    search.setQuery('café');
    search.setWholeCell(true);
    expect(search.matches()).toEqual([{ row: 0, col: 0 }]);
  });

  it('substitui tudo em um único passo de undo', () => {
    search.setQuery('café');
    search.setReplacement('chá');

    expect(search.replaceAll()).toBe(2);
    expect(doc.matrix()[0]?.slice(0, 3)).toEqual(['chá', 'chá com leite', 'Pão']);

    doc.undo();
    expect(doc.matrix()[0]?.slice(0, 3)).toEqual(['Café', 'café com leite', 'Pão']);
  });

  it('substitui somente o resultado atual', () => {
    search.setQuery('Pão');
    search.setReplacement('Bolo');

    expect(search.replaceCurrent()).toBe(1);
    expect(doc.matrix()[0]?.[2]).toBe('Bolo');
    expect(search.matches()).toHaveLength(0);

    doc.undo();
    expect(doc.matrix()[0]?.[2]).toBe('Pão');
  });

  it('não altera nada quando a substituição é igual ao texto', () => {
    search.setMatchCase(true);
    search.setQuery('Café');
    search.setReplacement('Café');
    const before = doc.serialize();

    expect(search.replaceAll()).toBe(0);
    expect(doc.serialize()).toBe(before);
  });
});
