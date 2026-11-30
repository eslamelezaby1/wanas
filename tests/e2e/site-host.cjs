// Opens the website in a plain window so the end-to-end tests can check it like a browser would.
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1440, height: 900, show: false });
  w.loadFile(path.join(__dirname, '..', '..', 'website', 'index.html'));
});
