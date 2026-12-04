import { describe, expect, it } from 'vitest';
import {
  columnLetter,
  detectSeparator,
  normalizeTable,
  parseCsv,
  rowToHtml,
  rowToTsv,
  rowsToHtml,
  rowsToTsv,
  serializeCsv,
  stripBom,
} from './csv';

describe('parseCsv', () => {
  it('lê campos simples', () => {
    expect(parseCsv('a,b\n1,2', { separator: ',' })).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('não cria linha extra quando o arquivo termina com quebra de linha', () => {
    expect(parseCsv('a,b\n1,2\n', { separator: ',' })).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('aceita CRLF', () => {
    expect(parseCsv('a,b\r\n1,2\r\n', { separator: ',' })).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('respeita aspas, separador interno e quebras de linha', () => {
    const text = 'id,descricao\n1,"dois, três\nlinhas"\n';
    expect(parseCsv(text, { separator: ',' })).toEqual([
      ['id', 'descricao'],
      ['1', 'dois, três\nlinhas'],
    ]);
  });

  it('desescapa aspas duplicadas', () => {
    expect(parseCsv('"a""b",c', { separator: ',' })).toEqual([['a"b', 'c']]);
  });

  it('aceita tabulação como separador', () => {
    expect(parseCsv('a\tb\n1\t2', { separator: '\t' })).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('aceita aspas diferentes', () => {
    expect(parseCsv("'a,b';c", { separator: ';', quote: "'" })).toEqual([['a,b', 'c']]);
  });

  it('ignora BOM', () => {
    expect(parseCsv('\uFEFFa;b', { separator: ';' })).toEqual([['a', 'b']]);
    expect(stripBom('\uFEFFx')).toBe('x');
  });

  it('preserva linhas com menos colunas', () => {
    expect(parseCsv('a,b,c\n1,2\n', { separator: ',' })).toEqual([
      ['a', 'b', 'c'],
      ['1', '2'],
    ]);
  });

  it('trata arquivo vazio sem linhas', () => {
    expect(parseCsv('', { separator: ',' })).toEqual([]);
    expect(parseCsv('\n', { separator: ',' })).toEqual([['']]);
  });
});

describe('serializeCsv', () => {
  it('adiciona aspas quando necessário', () => {
    const output = serializeCsv(
      [
        ['nome', 'observação'],
        ['Ana', 'gosta de "café", chá'],
      ],
      { separator: ',', quote: '"', eol: '\n' },
    );

    expect(output).toBe('nome,observação\nAna,"gosta de ""café"", chá"\n');
  });

  it('usa o separador, o fim de linha e o BOM configurados', () => {
    const output = serializeCsv(
      [
        ['a', 'b'],
        ['1', '2'],
      ],
      { separator: ';', eol: '\r\n', bom: true, trailingNewline: false },
    );

    expect(output).toBe('\uFEFFa;b\r\n1;2');
  });

  it('faz ida e volta com campos especiais', () => {
    const rows = [
      ['id', 'valor'],
      ['1', 'a;b'],
      ['2', 'linha 1\nlinha 2'],
      ['3', '"aspas"'],
    ];

    const text = serializeCsv(rows, { separator: ';', quote: '"', eol: '\r\n' });
    expect(parseCsv(text, { separator: ';', quote: '"' })).toEqual(rows);
  });
});

describe('detectSeparator', () => {
  it('detecta ponto e vírgula mesmo com vírgulas decimais', () => {
    const text = 'nome;valor\nCafé;1,50\nPão;2,25\nQueijo;10,90\n';
    expect(detectSeparator(text, ',')).toBe(';');
  });

  it('detecta vírgula em CSV comum', () => {
    const text = 'name,city,country\nAna,Recife,BR\nBia,Porto,PT\n';
    expect(detectSeparator(text, ';')).toBe(',');
  });

  it('detecta tabulação em TSV', () => {
    const text = 'id\tnome\n1\tAna\n2\tBia\n';
    expect(detectSeparator(text, ',')).toBe('\t');
  });

  it('mantém o fallback quando não há evidência', () => {
    expect(detectSeparator('uma coluna\noutra linha\n', ';')).toBe(';');
    expect(detectSeparator('', ',')).toBe(',');
  });

  it('detecta pipe', () => {
    const text = 'id|nome|valor\n1|Ana|10\n2|Bia|20\n';
    expect(detectSeparator(text, ',')).toBe('|');
  });
});

describe('clipboard row format', () => {
  it('separa as colunas com tabs e preserva células vazias', () => {
    expect(rowToTsv(['a', 'b', ''])).toBe('a\tb\t');
  });

  it('coloca aspas em campos com tab, quebra de linha ou aspas', () => {
    expect(rowToTsv(['a\tb', 'linha 1\nlinha 2', 'c"d'])).toBe(
      '"a\tb"\t"linha 1\nlinha 2"\t"c""d"',
    );
  });

  it('gera uma tabela HTML escapada para colar no Excel', () => {
    const html = rowToHtml(['a&b', '<x>', 'linha\nnova']);

    expect(html).toContain('<table><tbody><tr>');
    expect(html).toContain('<td>a&amp;b</td>');
    expect(html).toContain('<td>&lt;x&gt;</td>');
    expect(html).toContain('<td>linha<br>nova</td>');
  });

  it('monta várias linhas em TSV', () => {
    expect(rowsToTsv([['a', 'b'], ['1', '2']])).toBe('a\tb\r\n1\t2');
  });

  it('monta várias linhas em HTML', () => {
    const html = rowsToHtml([['a', 'b'], ['1', '2']]);
    expect(html.match(/<tr>/g)?.length).toBe(2);
    expect(html).toContain('<td>a</td><td>b</td>');
    expect(html).toContain('<td>1</td><td>2</td>');
  });
});

describe('normalizeTable', () => {
  it('preenche linhas para deixar a tabela retangular', () => {
    expect(normalizeTable([['a'], ['b', 'c', 'd']])).toEqual([
      ['a', '', ''],
      ['b', 'c', 'd'],
    ]);
  });

  it('garante pelo menos uma célula', () => {
    expect(normalizeTable([])).toEqual([['']]);
    expect(normalizeTable([[]])).toEqual([['']]);
  });
});

describe('columnLetter', () => {
  it('converte índices em letras de coluna', () => {
    expect(columnLetter(0)).toBe('A');
    expect(columnLetter(25)).toBe('Z');
    expect(columnLetter(26)).toBe('AA');
    expect(columnLetter(51)).toBe('AZ');
    expect(columnLetter(701)).toBe('ZZ');
    expect(columnLetter(702)).toBe('AAA');
  });
});
