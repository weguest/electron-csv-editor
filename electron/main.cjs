const { app, BrowserWindow, Menu, dialog, ipcMain, clipboard } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');

const devUrl = process.env.ELECTRON_START_URL || null;
const rendererIndex = path.join(__dirname, '..', 'dist', 'csv-editor', 'browser', 'index.html');

let mainWindow = null;
let isDirty = false;
let forceClose = false;
let startupFile = null;

function findFileInArgs(args) {
  for (const arg of args) {
    if (typeof arg !== 'string' || !arg || arg.startsWith('-')) {
      continue;
    }
    if (!/\.(csv|tsv|txt)$/i.test(arg)) {
      continue;
    }
    try {
      const resolved = path.resolve(arg);
      if (fsSync.statSync(resolved).isFile()) {
        return resolved;
      }
    } catch {
      // Ignora argumentos que não são arquivos válidos.
    }
  }
  return null;
}

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function sendMenuAction(action) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('menu:action', action);
  }
}

function showAbout() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Sobre o Electron CSV Editor',
    message: 'Electron CSV Editor',
    detail: [
      `Versão ${app.getVersion()}`,
      '',
      'Editor de arquivos CSV com separador global configurável.',
      '',
      `Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
    ].join('\n'),
    buttons: ['Fechar'],
    noLink: true,
  });
}

function buildMenu() {
  const template = [
    {
      label: 'Arquivo',
      submenu: [
        { label: 'Novo documento', accelerator: 'CmdOrCtrl+N', click: () => sendMenuAction('new') },
        { label: 'Abrir…', accelerator: 'CmdOrCtrl+O', click: () => sendMenuAction('open') },
        { type: 'separator' },
        { label: 'Salvar', accelerator: 'CmdOrCtrl+S', click: () => sendMenuAction('save') },
        {
          label: 'Salvar como…',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => sendMenuAction('save-as'),
        },
        { type: 'separator' },
        {
          label: 'Configurações…',
          accelerator: 'CmdOrCtrl+,',
          click: () => sendMenuAction('settings'),
        },
        { type: 'separator' },
        { role: 'quit', label: 'Sair' },
      ],
    },
    {
      label: 'Editar',
      submenu: [
        { label: 'Desfazer', accelerator: 'CmdOrCtrl+Z', click: () => sendMenuAction('undo') },
        { label: 'Refazer', accelerator: 'CmdOrCtrl+Y', click: () => sendMenuAction('redo') },
        {
          label: 'Duplicar linha',
          accelerator: 'CmdOrCtrl+D',
          click: () => sendMenuAction('duplicate-row'),
        },
        {
          label: 'Copiar seleção',
          accelerator: 'CmdOrCtrl+Shift+C',
          click: () => sendMenuAction('copy-selection'),
        },
        { type: 'separator' },
        { role: 'cut', label: 'Recortar' },
        { label: 'Copiar', accelerator: 'CmdOrCtrl+C', click: () => sendMenuAction('copy') },
        { role: 'paste', label: 'Colar' },
        { role: 'selectAll', label: 'Selecionar tudo' },
        { type: 'separator' },
        { label: 'Localizar', accelerator: 'CmdOrCtrl+F', click: () => sendMenuAction('find') },
        {
          label: 'Localizar e substituir',
          accelerator: 'CmdOrCtrl+H',
          click: () => sendMenuAction('replace'),
        },
      ],
    },
    {
      label: 'Exibir',
      submenu: [
        ...(devUrl ? [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }] : []),
        { role: 'resetZoom', label: 'Tamanho real' },
        { role: 'zoomIn', label: 'Ampliar' },
        { role: 'zoomOut', label: 'Reduzir' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Tela cheia' },
      ],
    },
    {
      label: 'Ajuda',
      submenu: [{ label: 'Sobre o Electron CSV Editor', click: showAbout }],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function handleClose(event) {
  if (forceClose || !isDirty || !mainWindow) {
    return;
  }

  event.preventDefault();

  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'warning',
    title: 'Alterações não salvas',
    message: 'Salvar as alterações antes de fechar?',
    detail: 'As alterações que não forem salvas serão perdidas.',
    buttons: ['Salvar', 'Descartar', 'Cancelar'],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  });

  if (choice === 0) {
    mainWindow.webContents.send('app:save-and-close');
  } else if (choice === 1) {
    forceClose = true;
    mainWindow.close();
  }
}

function isDevServerReady(url) {
  return fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(1500) })
    .then((response) => response.ok)
    .catch(() => false);
}

async function loadDevRenderer(win) {
  // Em desenvolvimento, mostra o último build imediatamente enquanto o
  // servidor do Angular compila; quando ele responde, troca para a URL de dev.
  if (fsSync.existsSync(rendererIndex)) {
    win.loadFile(rendererIndex).catch(() => {});
  }

  while (!win.isDestroyed()) {
    if (await isDevServerReady(devUrl)) {
      if (!win.isDestroyed()) {
        try {
          await win.loadURL(devUrl);
          return;
        } catch {
          // Servidor ainda instável: tenta novamente no próximo ciclo.
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 860,
    minHeight: 560,
    backgroundColor: '#f3f5f1',
    title: 'Electron CSV Editor',
    show: false,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow = win;

  win.once('ready-to-show', () => {
    win.show();
  });

  win.on('close', (event) => {
    void handleClose(event);
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.webContents.on('will-navigate', (event, url) => {
    if (devUrl && url.startsWith(devUrl)) {
      return;
    }
    if (!devUrl && url.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  if (devUrl) {
    void loadDevRenderer(win);
  } else {
    win.loadFile(rendererIndex).catch(() => {
      dialog.showErrorBox(
        'Build não encontrado',
        'A pasta dist/csv-editor/browser não existe. Execute "npm run build" antes de abrir o Electron.',
      );
    });
  }
}

function sanitizeFileName(name) {
  const base = path.basename(String(name || 'documento.csv')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-');
  return base.trim() || 'documento.csv';
}

ipcMain.handle('dialog:open', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Abrir arquivo CSV',
    properties: ['openFile'],
    filters: [
      { name: 'Arquivos CSV', extensions: ['csv', 'tsv', 'txt'] },
      { name: 'Todos os arquivos', extensions: ['*'] },
    ],
  });

  const filePath = result.filePaths?.[0];
  if (result.canceled || !filePath) {
    return null;
  }

  const content = await fs.readFile(filePath, 'utf8');
  return { filePath, content };
});

ipcMain.handle('file:read', async (_event, filePath) => {
  if (typeof filePath !== 'string' || !filePath) {
    throw new Error('Caminho de arquivo inválido.');
  }
  return fs.readFile(filePath, 'utf8');
});

ipcMain.handle('dialog:save', async (_event, payload) => {
  const defaultName = sanitizeFileName(payload?.defaultName);
  const defaultPath =
    typeof payload?.defaultPath === 'string' && payload.defaultPath
      ? payload.defaultPath
      : path.join(app.getPath('documents'), defaultName);

  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Salvar arquivo CSV',
    defaultPath,
    filters: [
      { name: 'Arquivos CSV', extensions: ['csv'] },
      { name: 'Arquivos TSV', extensions: ['tsv'] },
      { name: 'Todos os arquivos', extensions: ['*'] },
    ],
  });

  if (result.canceled || !result.filePath) {
    return null;
  }

  let filePath = result.filePath;
  if (!path.extname(filePath)) {
    filePath += '.csv';
  }

  await fs.writeFile(filePath, String(payload?.content ?? ''), 'utf8');
  return { filePath };
});

ipcMain.handle('file:write', async (_event, payload) => {
  const filePath = payload?.filePath;
  if (typeof filePath !== 'string' || !filePath) {
    throw new Error('Caminho de arquivo inválido.');
  }
  await fs.writeFile(filePath, String(payload?.content ?? ''), 'utf8');
});

ipcMain.handle('settings:load', async () => {
  try {
    const raw = await fs.readFile(settingsPath(), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
});

ipcMain.handle('settings:save', async (_event, settings) => {
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  await fs.writeFile(settingsPath(), JSON.stringify(settings, null, 2), 'utf8');
});

ipcMain.handle('clipboard:write', (_event, payload) => {
  const text = typeof payload?.text === 'string' ? payload.text : '';
  const html = typeof payload?.html === 'string' ? payload.html : undefined;

  if (html) {
    clipboard.write({ text, html });
    // Em algumas combinações Windows/Electron o formato HTML não é aceito;
    // garante que o texto (TSV) esteja disponível para colar no Excel.
    if (clipboard.readText() !== text) {
      clipboard.writeText(text);
    }
  } else {
    clipboard.writeText(text);
  }
});

ipcMain.handle('app:startup-file', async () => {
  if (!startupFile) {
    return null;
  }
  const content = await fs.readFile(startupFile, 'utf8');
  return { filePath: startupFile, content };
});

ipcMain.on('window:title', (_event, title) => {
  if (mainWindow && !mainWindow.isDestroyed() && typeof title === 'string') {
    mainWindow.setTitle(title.slice(0, 200));
  }
});

ipcMain.on('window:dirty', (_event, dirty) => {
  isDirty = Boolean(dirty);
});

ipcMain.on('window:close-confirmed', () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  forceClose = true;
  mainWindow.close();
});

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
} else {
  app.on('second-instance', async (_event, argv) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }

    const filePath = findFileInArgs(argv);
    if (!filePath || !mainWindow) {
      return;
    }

    try {
      const content = await fs.readFile(filePath, 'utf8');
      mainWindow.webContents.send('app:open-file', { filePath, content });
    } catch {
      // Se o arquivo não puder ser lido, o app apenas ganha foco.
    }
  });

  app.whenReady().then(() => {
    app.setName('Electron CSV Editor');
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.mitech.electroncsveditor');
    }

    startupFile = findFileInArgs(process.argv);
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
