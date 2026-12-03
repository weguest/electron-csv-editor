# Electron CSV Editor

[![CI](https://github.com/weguest/electron-csv-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/weguest/electron-csv-editor/actions/workflows/ci.yml)
[![Última versão](https://img.shields.io/github/v/release/weguest/electron-csv-editor?display_name=tag&sort=semver)](https://github.com/weguest/electron-csv-editor/releases/latest)

**Electron CSV Editor** é um editor de arquivos CSV para desktop, feito com **Angular 22** e **Electron 45**. Abre, edita e salva arquivos localmente, com separador global configurável e detecção automática ao abrir.

![Tela inicial do Electron CSV Editor](docs/welcome.png)

## Baixar

Baixe a versão mais recente na página de **[Releases](https://github.com/weguest/electron-csv-editor/releases/latest)**:

- **Instalador (NSIS)**: `Electron-CSV-Editor-<versão>-setup.exe`
- **Portátil**: `Electron-CSV-Editor-<versão>-portable.exe` (não precisa instalar)
- Cada release inclui `SHA256SUMS.txt` para conferir os downloads.

O executável não tem assinatura de código; o Windows SmartScreen pode pedir confirmação na primeira execução.

## Recursos

- Abrir, salvar e **Salvar como**, com proteção contra perda de alterações.
- Arrastar e soltar arquivos na janela; também abre arquivos passados por linha de comando ou pelo "Abrir com" do Windows.
- Grade editável com virtualização de linhas, navegação por teclado e colagem de blocos vindos do Excel.
- Inserir e excluir linhas/colunas; desfazer e refazer até 250 alterações.
- **Duplicar a linha selecionada** com um botão na barra ou `Ctrl+D`.
- **Destaque suave na linha ativa**, deixando claro onde você está sem competir com a célula selecionada.
- **Menu de contexto na linha** (botão direito no número ou clique no `⋮`): duplicar, adicionar linha acima/abaixo e excluir.
- **Separador global**: vírgula, ponto e vírgula, tabulação, pipe ou caractere personalizado.
- Detecção automática do separador ao abrir (pode ser desligada nas configurações).
- Formato de saída ajustável: aspas, LF/CRLF, BOM UTF-8 e primeira linha como cabeçalho.
- Tema claro, escuro ou acompanhando o sistema.
- Configurações persistidas entre sessões.

## Requisitos

- Node.js **24.15+** (ou 22.22+) — exigência do Angular 22
- npm 11+

## Como rodar

```bash
npm install
npm run dev
```

`npm run dev` inicia o servidor do Angular e abre a janela do Electron apontando para ele.

Para trabalhar apenas na interface, no navegador:

```bash
npm start
```

Nesse modo, abrir/salvar usam os recursos do navegador (input de arquivo e download).

## Build e distribuição

```bash
npm run build            # compila o renderer Angular em dist/csv-editor
npm run desktop          # compila e abre a versão de produção no Electron
npm run pack             # gera um app desempacotado em release/
npm run dist             # gera instalador NSIS + executável portátil
npm run dist:portable    # gera somente o executável portátil
```

Os artefatos saem em `release/`:

- `Electron-CSV-Editor-<versão>-setup.exe`
- `Electron-CSV-Editor-<versão>-portable.exe`

O instalador e o portátil usam o ícone em `build/icon.png`. Para regenerá-lo:

```bash
npm run icon
```

## Releases e CI

- **CI** (`.github/workflows/ci.yml`): roda testes e build em todo push para `main` e em pull requests.
- **Release** (`.github/workflows/release.yml`): dispara ao enviar uma tag `v*` ou manualmente pelo `workflow_dispatch` (informando a tag existente). Ele compila instalador + portátil, gera `SHA256SUMS.txt` e publica tudo em **GitHub Releases**.

Para lançar uma versão:

```bash
npm version patch --no-git-tag-version   # ou minor/major: atualiza package.json e lock
git add package.json package-lock.json
git commit -m "chore: release v1.0.1"
git tag v1.0.1
git push origin main --tags
```

O workflow usa a versão do `package.json` nos nomes dos artefatos, então mantenha a tag alinhada (ex.: `v1.0.1`).

## Testes

```bash
npm test
```

Os testes cobrem o parser/serializador CSV, a detecção de separador e a normalização de tabelas.

## O separador global

![Grade do editor](docs/editor.png)

O separador é uma preferência única, usada tanto na leitura quanto na gravação:

- Ao **abrir** um arquivo, ele é interpretado com o separador configurado.
- Com **Detectar o separador automaticamente** ligado (padrão), o app analisa o arquivo e, se encontrar um separador mais consistente, atualiza a configuração global. Um aviso informa a mudança.
- Ao **aplicar** um novo separador com um arquivo aberto, o app pergunta:
  - **Reinterpretar arquivo**: relê o último conteúdo salvo com o novo separador.
  - **Manter a tabela**: preserva os dados atuais e converte o arquivo ao salvar.
- Ao **salvar**, todos os campos são gravados com o separador configurado, inclusive os que precisam de aspas.

O botão **Detectar do arquivo** nas configurações faz a mesma análise sob demanda.

## Linha ativa e menu de contexto

A linha da célula selecionada recebe um destaque suave, mais discreto que o destaque da célula. O número da linha mostra uma barrinha de acento e, ao passar o mouse, um botão `⋮`.

Clique com o **botão direito no número da linha** (ou no `⋮`) para abrir o menu de contexto:

- **Duplicar linha** (`Ctrl+D`)
- **Adicionar linha acima**
- **Adicionar linha abaixo**
- **Excluir linha** (desabilitado quando resta apenas uma linha)

![Menu de contexto da linha](docs/row-menu.png)

## Atalhos

| Ação | Atalho |
| --- | --- |
| Novo documento | `Ctrl+N` |
| Abrir | `Ctrl+O` |
| Salvar | `Ctrl+S` |
| Salvar como | `Ctrl+Shift+S` |
| Desfazer | `Ctrl+Z` |
| Refazer | `Ctrl+Y` / `Ctrl+Shift+Z` |
| Duplicar linha selecionada | `Ctrl+D` |
| Configurações | `Ctrl+,` |
| Próxima célula | `Tab` |
| Linha abaixo / acima | `Enter` / `Shift+Enter` |
| Navegar entre linhas | `↑` / `↓` |
| Cancelar edição da célula | `Esc` |
| Limpar célula | `Delete` |
| Colar bloco | `Ctrl+V` (a partir de uma célula) |

## Estrutura

```
electron/
  main.cjs        janela, menus, diálogos e acesso ao sistema de arquivos
  preload.cjs     ponte segura (contextBridge) para o renderer
.github/workflows/
  ci.yml          testes e build em push/PR
  release.yml     instalador + portátil publicados em Releases
src/app/
  core/
    csv.ts        parser, serializador, detecção e utilitários
    settings.ts   modelo e validação das preferências
    services/     documentos, arquivos, configurações, confirmações e avisos
  components/     toolbar, grade virtualizada, configurações e diálogos
  shared/         ícones e diretiva de sincronização das células
scripts/
  make-icon.mjs   gerador do ícone do aplicativo
exemplos/
  produtos.csv    arquivo de exemplo com ponto e vírgula
```

## Configurações no disco

As preferências ficam no diretório de dados do usuário do Electron:

- Windows: `%APPDATA%\electron-csv-editor\settings.json`

O conteúdo dos arquivos é sempre lido e gravado em **UTF-8**. A opção de BOM ajuda o Excel a reconhecer acentos.

## Limitações atuais

- Codificação fixa em UTF-8 (sem Latin-1/Windows-1252).
- A cópia/seleção é de uma célula por vez; a colagem aceita blocos.
- Sem fórmulas, localizar/substituir ou múltiplas abas.
- Arquivos muito grandes são lidos de uma vez: a grade virtualiza a renderização, mas a leitura inicial é síncrona.

## Segurança no Electron

O renderer roda com `contextIsolation`, `sandbox` e sem `nodeIntegration`. Todo acesso a arquivos e configurações passa por IPC explícito no processo principal, e a janela tem uma Content Security Policy restritiva.

## Versões

### 2.0.0

- Nova identidade do aplicativo: **Electron CSV Editor**, com pacote, instalador, executável portátil e diretório de configurações renomeados.
- Atualização dos textos, menus, título da janela e documentação para o novo nome.

### 1.2.0

- Destaque suave na linha inteira da célula ativa.
- Menu de contexto no número da linha (botão direito ou `⋮`) com duplicar, adicionar acima, adicionar abaixo e excluir.
- Foco automático na nova linha ao inserir, duplicar ou excluir pela barra de ferramentas.

### 1.1.0

- Duplicação rápida da linha selecionada (botão na barra, menu Editar e `Ctrl+D`), com desfazer/refazer.
- Contraste corrigido para texto selecionado no tema escuro.

### 1.0.0

- Primeira versão: abertura/gravação de CSV, grade editável virtualizada, desfazer/refazer, inserção de linhas/colunas, separador global com detecção automática, formatos de saída ajustáveis e temas claro/escuro/sistema.
- Distribuição via instalador NSIS e executável portátil.
