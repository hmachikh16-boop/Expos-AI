'use strict';

/* اختبار سريع: توليد PDF عربي من نافذة مخفية عبر printToPDF */

const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(async function () {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  const html = '<!DOCTYPE html><html dir="rtl" lang="ar"><body style="font-family:Segoe UI,Tahoma;padding:24px">' +
    '<h1 style="color:#0d9488">دفتر الديون</h1>' +
    '<p>تقرير تجريبي للديون والمدفوعات</p>' +
    '<table border="1" style="border-collapse:collapse;width:100%">' +
    '<tr style="background:#0f766e;color:#fff"><th>الجهة</th><th>الإجمالي</th><th>المتبقي</th></tr>' +
    '<tr><td>بنك الراجحي</td><td>48,000 ر.س</td><td>42,000 ر.س</td></tr>' +
    '<tr><td>تقسيط السيارة</td><td>96,000 ر.س</td><td>88,000 ر.س</td></tr>' +
    '</table></body></html>';

  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  const pdf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' });
  const out = path.join(__dirname, '..', 'dist', 'test-report.pdf');
  fs.writeFileSync(out, pdf);
  console.log('PDF OK: ' + out + ' (' + pdf.length + ' bytes)');
  app.quit();
});
