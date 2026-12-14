// Nexus for Windows: a small Electron shell around the live site, so the app always has
// the latest version and talks to the same chat server as the browser.
const { app, BrowserWindow, dialog, session, shell } = require("electron");
const path = require("node:path");

const APP_URL = process.env.NEXUS_URL || "https://nexus-chat-three-swart.vercel.app/";
const APP_ORIGIN = new URL(APP_URL).origin;
const BACKGROUND = "#0b1033";

/** Only the site itself opens inside the app; every other link goes to the default browser. */
function isAppUrl(url) {
  try {
    return new URL(url).origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function openExternal(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    title: "Nexus",
    backgroundColor: BACKGROUND,
    autoHideMenuBar: true,
    show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });

  win.once("ready-to-show", () => win.show());

  const { webContents } = win;
  webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });
  webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file:") || isAppUrl(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  // No connection: show a small offline page with a retry button instead of a blank window.
  webContents.on("did-fail-load", (_event, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* aborted, e.g. a redirect */) return;
    win.loadFile(path.join(__dirname, "offline.html"), { query: { retry: url || APP_URL } });
  });

  // Inside a room the site asks before the page unloads. Browsers show their own prompt;
  // Electron would silently refuse to close, so ask here instead.
  webContents.on("will-prevent-unload", event => {
    const choice = dialog.showMessageBoxSync(win, {
      type: "question",
      buttons: ["Leave", "Stay"],
      defaultId: 1,
      cancelId: 1,
      title: "Leave this room?",
      message: "Leave this room?",
      detail: "If you're the last person here, the room closes and its messages are deleted.",
    });
    if (choice === 0) event.preventDefault();
  });

  // Lets the site know it's inside the app (it hides the "Get the app" section).
  webContents.setUserAgent(`${webContents.getUserAgent()} NexusApp/windows`);
  win.loadURL(APP_URL);
  return win;
}

// One window at a time: a second launch focuses the existing one.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    // The site only needs the clipboard (copying invite links); refuse everything else.
    const allowed = new Set(["clipboard-sanitized-write", "fullscreen"]);
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(allowed.has(permission)));
    session.defaultSession.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));

    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
