const { app, BrowserWindow, shell, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const isMac = process.platform === "darwin";

function webRoot() {
  // Packaged: electron-builder copies ../../dist to <resources>/app/web.
  const packaged = path.join(process.resourcesPath || "", "app", "web");
  if (fs.existsSync(path.join(packaged, "index.html"))) return packaged;
  // Development: run from apps/desktop, the web build lives two levels up.
  return path.join(__dirname, "..", "..", "dist");
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 900,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: "#edf0e8",
    title: "Tidy",
    titleBarStyle: isMac ? "hiddenInset" : "default",
    autoHideMenuBar: !isMac,
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  const root = webRoot();
  const index = path.join(root, "index.html");
  if (!fs.existsSync(index)) {
    throw new Error("Web build missing at " + index + " — run `bun run build` first.");
  }
  win.loadFile(index);

  // Keep the shell local: external links open in the real browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  return win;
}

app.whenReady().then(() => {
  createWindow();

  if (isMac) {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: "appMenu" },
        { role: "editMenu" },
        { role: "viewMenu" },
        { role: "windowMenu" },
      ]),
    );
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (!isMac) app.quit();
});
