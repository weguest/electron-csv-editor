# Electron CSV Editor

[![CI](https://github.com/weguest/electron-csv-editor/actions/workflows/ci.yml/badge.svg)](https://github.com/weguest/electron-csv-editor/actions/workflows/ci.yml)
[![Última versão](https://img.shields.io/github/v/release/weguest/electron-csv-editor?display_name=tag&sort=semver)](https://github.com/weguest/electron-csv-editor/releases/latest)

**Electron CSV Editor** é um editor de arquivos CSV para desktop, feito com **Angular 22** e **Electron 45**. Abre, edita e salva arquivos localmente, com separador global configurável e detecção automática ao abrir.

![Tela inicial do Electron CSV Editor](docs/welcome.png)

## Baixar

Baixe a versão mais recente na página de **[Releases](https://github.com/weguest/electron-csv-editor/releases/latest)**:

- **Instalador (NSIS)**: `Electron-CSV-Editor-<versão>-setup.exe` — recomendado para uso diário; abre em cerca de 1 segundo.
- **Portátil**: `Electron-CSV-Editor-<versão>-portable.exe` (não precisa instalar) — extrai os arquivos do Electron a cada execução, por isso leva alguns segundos e mostra uma tela de carregamento antes de abrir.
- Cada release inclui `SHA256SUMS.txt` para conferir os downloads.

O executável não tem assinatura de código; o Windows SmartScreen pode pedir confirmação na primeira execução.

## Recursos

- Abrir, salvar e **Salvar como**, com proteção contra perda de alterações.
- Arrastar e soltar arquivos na janela; também abre arquivos passados por linha de comando ou pelo "Abrir com" do Windows.
- Grade editável com virtualização de linhas, navegação por teclado e colagem de blocos vindos do Excel.
- Inserir e excluir linhas/colunas; desfazer e refazer até 250 alterações.
- **Duplicar a linha selecionada** pelo menu **Linha**, menu da linha ou `Ctrl+D`.
- **Selecionar um intervalo** arrastando sobre as células ou com `Shift+clique`, e **copiar para o Excel** com `Ctrl+C`, `Ctrl+Shift+C` ou o botão da barra.
- **Copiar a linha inteira** pelo menu da linha.
- **Localizar e substituir** com `Ctrl+F` e `Ctrl+H`, destaque dos resultados, diferença de maiúsculas, célula inteira e substituição em lote desfazível.
- **Destaque suave na linha ativa**, deixando claro onde você está sem competir com a célula selecionada.
- **Menu de contexto na linha** (botão direito no número ou clique no `⋮`): duplicar, adicionar linha acima/abaixo e excluir.
- **Separador global**: vírgula, ponto e vírgula, tabulação, pipe ou caractere personalizado.
- Detecção automática do separador ao abrir (pode ser desligada nas configurações).
- Formato de saída ajustável: aspas, LF/CRLF, BOM UTF-8 e primeira linha como cabeçalho.
- Tema claro, escuro ou acompanhando o sistema.
- Configurações persistidas entre sessões.

## Barra de ferramentas

A barra está organizada em grupos:

- **Arquivo** — Novo, Abrir, Salvar e Salvar como.
- **Histórico** — desfazer e refazer.
- **Copiar** — copia a seleção atual para o Excel.
- **Linha / Coluna** — menus suspensos com duplicar, inserir e excluir.

O separador global fica na barra de status e nas configurações, sem um segundo controle na barra. No canto direito, o ícone de busca abre o localizar.

![Barra de ferramentas](docs/toolbar.png)

## Requisitos

- Node.js **24.15+** (ou 22.22+) — exigência do Angular 22
- npm 11+

## Como rodar

```bash
npm install
npm run desktop   # compila o Angular e abre a versão de produção
npm run electron  # abre direto o último build, sem recompilar (~1s)
```

Para desenvolver com recarga automática:

```bash
npm run dev
```

`npm run dev` sobe o servidor do Angular em `127.0.0.1:14200` (porta dedicada, sem conflitar com outros projetos na 4200). O Electron abre na hora com o último build e troca para o servidor de desenvolvimento assim que ele termina de compilar; se ainda não existir build, a janela aguarda o servidor.

Para trabalhar apenas na interface, no navegador:

```bash
npm start
```

Nesse modo, abrir/salvar usam os recursos do navegador (input de arquivo e download).

## Build e distribuição

```bash
npm run build            # compila o renderer Angular em dist/csv-editor
npm run desktop          # compila e abre a versão de produção no Electron
npm run electron         # abre o último build no Electron
npm run pack             # gera um app desempacotado em release/
npm run dist             # gera instalador NSIS + executável portátil
npm run dist:portable    # gera somente o executável portátil
```

Os artefatos saem em `release/`:

- `Electron-CSV-Editor-<versão>-setup.exe`
- `Electron-CSV-Editor-<versão>-portable.exe`

O instalador e o portátil usam o ícone em `build/icon.png`; o portátil também usa a tela de carregamento `build/splash.bmp` enquanto extrai os arquivos. Para regenerar o ícone:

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

- **Copiar linha** (`Ctrl+Shift+C`)
- **Duplicar linha** (`Ctrl+D`)
- **Adicionar linha acima**
- **Adicionar linha abaixo**
- **Excluir linha** (desabilitado quando resta apenas uma linha)

![Menu de contexto da linha](docs/row-menu.png)

## Copiar para o Excel

Selecione uma ou mais células:

- **Arraste** sobre as células para formar um intervalo.
- **Shift+clique** estende a seleção a partir da célula ativa.
- O cabeçalho fixo mostra só as letras; a linha de cabeçalho continua sendo a primeira linha da tabela.

Depois use o botão de copiar na barra, `Ctrl+C` ou `Ctrl+Shift+C`. O conteúdo é copiado como **texto separado por tabulações (TSV)**, formato que o Excel usa para distribuir os campos em linhas e colunas; quando o sistema aceita, uma tabela HTML também é incluída na área de transferência. Para copiar a **linha inteira**, use **Copiar linha** no menu da linha.

No Excel, basta selecionar a célula inicial e usar `Ctrl+V`.

## Localizar e substituir

Abra com `Ctrl+F`, pelo ícone de busca no canto direito da barra ou pelo menu **Editar → Localizar**. A janela tem as abas **Localizar** e **Substituir**; `Ctrl+H` abre direto na aba de substituição.

- `Enter` / `Shift+Enter` navegam pelos resultados.
- **Diferenciar maiúsculas de minúsculas** e **Célula inteira** refinam a busca.
- Os resultados ficam destacados na grade; o resultado ativo é o mais forte e move a seleção da planilha para a célula encontrada.
- **Substituir** altera o resultado atual; **Substituir tudo** altera todas as células encontradas.
- Toda substituição em lote vira **um único passo de desfazer**. Use o botão **Desfazer** na janela ou `Ctrl+Z` depois de fechar.
- `Esc` fecha a janela e devolve o foco para a grade.

![Localizar e substituir](docs/find.png)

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
| Copiar seleção/intervalo para o Excel | `Ctrl+C` ou `Ctrl+Shift+C` |
| Localizar | `Ctrl+F` |
| Localizar e substituir | `Ctrl+H` |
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

### 2.4.2

- Campos **Localizar** e **Substituir por** agora têm a mesma largura; o contador e as setas de navegação ficam na linha do rótulo.

### 2.4.1

- Ajuste das proporções do modal de localizar: mais compacto, com título visível e altura estável entre as abas.

### 2.4.0

- Localizar e substituir agora em uma janela modal com abas **Localizar** e **Substituir**.
- O resultado ativo move a seleção da planilha, mantendo os destaques de todos os resultados.
- As opções de maiúsculas/minúsculas e célula inteira passam a usar checkboxes na janela.
- Botão **Desfazer** na própria janela para reverter a última substituição sem precisar fechá-la.

### 2.3.0

- Localizar no documento com destaque de todos os resultados, navegação e opções de maiúsculas/minúsculas e célula inteira.
- Localizar e substituir, com substituição do resultado atual ou de todos, em um único passo de desfazer.
- Barra de localizar acessível pelo `Ctrl+F`/`Ctrl+H`, pelo ícone de busca na barra e pelo menu Editar.

### 2.2.0

- Barra de ferramentas reorganizada em grupos de arquivo, histórico, cópia e estrutura.
- Ações de linha e coluna agora ficam em menus suspensos rotulados, com opções claras de inserir, duplicar e excluir.
- O chip duplicado de separador foi removido da barra; a configuração continua na barra de status e nas preferências.

### 2.1.0

- Seleção de intervalo arrastando, com `Shift+clique` e visual de intervalo.
- Copiar a seleção (uma ou várias linhas/colunas) como TSV e tabela HTML para colar no Excel, via `Ctrl+C`, `Ctrl+Shift+C`, barra de ferramentas ou menu da linha.
- Corrigida a duplicação visual do cabeçalho: o cabeçalho fixo agora mostra apenas as letras das colunas, e a primeira linha continua sendo o cabeçalho da tabela.
- Ao abrir um arquivo com cabeçalho, a seleção inicial vai para a primeira linha de dados.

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
