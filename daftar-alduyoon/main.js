'use strict';

const { app, BrowserWindow, dialog, Menu, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000; // كل 4 ساعات
const DEFAULT_UPDATE_URL = 'https://github.com/hmachikh16-boop/Expos-AI/releases/download/daftar-alduyoon-latest/';

let mainWindow = null;
let manualCheck = false;
let updateTimer = null;

/* ---------- إعدادات التحديث ----------
   يمكن تغيير رابط خادم التحديثات دون إعادة البناء عبر الملف:
   %APPDATA%\daftar-alduyoon\update-config.json
*/
function readUpdateConfig() {
  const defaults = { provider: 'generic', url: DEFAULT_UPDATE_URL };
  try {
    const configPath = path.join(app.getPath('userData'), 'update-config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return Object.assign(defaults, cfg);
    }
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify(defaults, null, 2), 'utf8');
  } catch (err) {
    console.error('[updates] config error:', err);
  }
  return defaults;
}

/* ---------- النافذة ---------- */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 600,
    title: 'دفتر الديون',
    backgroundColor: '#f3f5f9',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'app', 'index.html'));
  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

function showMessage(options) {
  if (!mainWindow || mainWindow.isDestroyed()) return Promise.resolve({ response: 0 });
  return dialog.showMessageBox(mainWindow, options);
}

/* ---------- التحديث التلقائي ---------- */
function setupUpdater() {
  if (!app.isPackaged) {
    console.log('[updates] skipped in dev mode');
    return;
  }

  const cfg = readUpdateConfig();
  try {
    autoUpdater.setFeedURL({ provider: cfg.provider, url: cfg.url });
  } catch (err) {
    console.error('[updates] setFeedURL failed:', err);
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('checking-for-update', function () {
    console.log('[updates] checking...');
  });

  autoUpdater.on('update-available', function (info) {
    showMessage({
      type: 'info',
      title: 'تحديث جديد',
      message: 'يتوفر إصدار جديد (' + info.version + ').',
      detail: 'سيتم تنزيله في الخلفية، وسيُطلب منك إعادة التشغيل عند اكتمال التنزيل.',
      buttons: ['حسنًا']
    });
  });

  autoUpdater.on('update-not-available', function () {
    if (manualCheck) {
      showMessage({
        type: 'info',
        title: 'التحديثات',
        message: 'أنت تستخدم أحدث إصدار.',
        detail: 'الإصدار الحالي: ' + app.getVersion(),
        buttons: ['حسنًا']
      });
    }
    manualCheck = false;
  });

  autoUpdater.on('error', function (err) {
    console.error('[updates] error:', err);
    if (manualCheck) {
      showMessage({
        type: 'error',
        title: 'تعذر التحقق من التحديثات',
        message: 'لم يتم الاتصال بخادم التحديثات.',
        detail: String((err && err.message) || err),
        buttons: ['حسنًا']
      });
    }
    manualCheck = false;
  });

  autoUpdater.on('update-downloaded', function (info) {
    showMessage({
      type: 'info',
      title: 'التحديث جاهز',
      message: 'تم تنزيل الإصدار ' + info.version + ' بنجاح.',
      detail: 'هل تريد إعادة تشغيل التطبيق الآن لتثبيت التحديث؟',
      buttons: ['إعادة التشغيل الآن', 'لاحقًا'],
      defaultId: 0,
      cancelId: 1
    }).then(function (result) {
      if (result.response === 0) autoUpdater.quitAndInstall();
    });
  });

  function checkForUpdates(manual) {
    manualCheck = !!manual;
    autoUpdater.checkForUpdates().catch(function (err) {
      console.error('[updates] check failed:', err);
    });
  }

  // فحص بعد الإقلاع وبشكل دوري
  setTimeout(function () { checkForUpdates(false); }, 8000);
  updateTimer = setInterval(function () { checkForUpdates(false); }, CHECK_INTERVAL_MS);

  const menu = Menu.buildFromTemplate([
    {
      label: 'التطبيق',
      submenu: [
        { label: 'التحقق من التحديثات', click: function () { checkForUpdates(true); } },
        {
          label: 'مجلد ملفات التطبيق',
          click: function () { shell.openPath(app.getAppPath()); }
        },
        { type: 'separator' },
        {
          label: 'حول التطبيق',
          click: function () {
            showMessage({
              type: 'info',
              title: 'حول التطبيق',
              message: 'دفتر الديون',
              detail: 'الإصدار: ' + app.getVersion() + '\nتطبيق احترافي لإدارة الديون والمدفوعات.',
              buttons: ['حسنًا']
            });
          }
        },
        { type: 'separator' },
        { role: 'quit', label: 'خروج' }
      ]
    },
    {
      label: 'عرض',
      submenu: [
        { role: 'reload', label: 'إعادة تحميل' },
        { role: 'toggleDevTools', label: 'أدوات المطور' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'الحجم الأصلي' },
        { role: 'zoomIn', label: 'تكبير' },
        { role: 'zoomOut', label: 'تصغير' },
        { role: 'togglefullscreen', label: 'ملء الشاشة' }
      ]
    }
  ]);
  Menu.setApplicationMenu(menu);
}

/* ---------- تصدير PDF ---------- */
function setupPdfExport() {
  ipcMain.handle('export-pdf', async function (event, html) {
    if (typeof html !== 'string' || !html || html.length > 5 * 1024 * 1024) {
      return { saved: false, error: 'تقرير غير صالح' };
    }

    let pdfWin = null;
    try {
      pdfWin = new BrowserWindow({
        show: false,
        webPreferences: { sandbox: true, contextIsolation: true }
      });

      await pdfWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

      const pdf = await pdfWin.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 }
      });

      const defaultName = 'ديون-' + new Date().toISOString().slice(0, 10) + '.pdf';
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'حفظ تقرير الديون',
        defaultPath: path.join(app.getPath('documents'), defaultName),
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      });

      if (result.canceled || !result.filePath) return { saved: false, canceled: true };

      fs.writeFileSync(result.filePath, pdf);
      return { saved: true, path: result.filePath };
    } catch (err) {
      console.error('[pdf] export failed:', err);
      return { saved: false, error: String((err && err.message) || err) };
    } finally {
      if (pdfWin && !pdfWin.isDestroyed()) pdfWin.destroy();
    }
  });
}

/* ---------- دورة حياة التطبيق ---------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', function () {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(function () {
    createWindow();
    setupPdfExport();
    setupUpdater();

    app.on('activate', function () {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', function () {
    if (updateTimer) clearInterval(updateTimer);
    app.quit();
  });
}
