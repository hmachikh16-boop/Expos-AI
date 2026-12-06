'use strict';

/*
  خادم تحديثات محلي بسيط.
  يشغّل ملفات مجلد dist (التي ينتجها electron-builder) على المنفذ 8080،
  لكي يتلقى التطبيق المثبّت تحديثاته من:
      http://localhost:8080/updates/

  الاستخدام:
      npm run dist      (لبناء إصدار جديد بعد رفع رقم الإصدار في package.json)
      npm run serve-updates
*/

const http = require('http');
const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', 'dist');
const port = Number(process.env.PORT || 8080);
const prefix = '/updates/';

const MIME = {
  '.yml': 'text/yaml; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.exe': 'application/octet-stream',
  '.blockmap': 'application/octet-stream',
  '.zip': 'application/zip'
};

const server = http.createServer(function (req, res) {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (!urlPath.startsWith(prefix)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 — updates are served under ' + prefix);
    return;
  }

  const rel = urlPath.slice(prefix.length) || 'latest.yml';
  const filePath = path.resolve(distDir, rel);

  // منع الخروج من مجلد dist
  if (!filePath.startsWith(distDir + path.sep) && filePath !== distDir) {
    res.writeHead(403);
    res.end('403');
    return;
  }

  fs.readFile(filePath, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 — ' + rel + ' not found in dist');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length
    });
    res.end(data);
  });
});

server.listen(port, function () {
  console.log('Update server: http://localhost:' + port + prefix);
  console.log('Serving files from: ' + distDir);
});
