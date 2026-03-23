import { app, BrowserWindow, globalShortcut, ipcMain, shell } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { handleAction } from './actions.js';
import { parseIntent } from './brain.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let chatHistory = []; // Stores { role: 'user' | 'assistant', content: string }

function sendStatus(type, message) {
  if (mainWindow) {
    mainWindow.webContents.send('status-update', { type, message });
  }
}
global.sendStatus = sendStatus;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 700,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.on('blur', () => {
    mainWindow.hide();
  });
}

app.whenReady().then(() => {
  createWindow();

  const ret = globalShortcut.register('CommandOrControl+Space', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  if (!ret) {
    console.log('registration failed');
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('process-command', async (event, command) => {
  try {
    sendStatus('thought', "Analyzing your request with context from our conversation...");
    
    const intent = await parseIntent(command, chatHistory);
    sendStatus('intent', `Parsed Intent: ${intent.action} on "${intent.filename || 'files'}" in ${intent.location || 'current dir'}`);
    
    sendStatus('action', `Executing ${intent.action} operation...`);
    const result = await handleAction(intent);
    
    // Add to history after result is available
    chatHistory.push({ role: 'user', content: command });
    
    let resultSummary = "";
    if (Array.isArray(result)) {
      resultSummary = `Found ${result.length} files: ${result.slice(0, 3).map(f => `${f.name} (at ${f.path})`).join(', ')}${result.length > 3 ? '...' : ''}`;
    } else if (result.success) {
      resultSummary = `Success: ${Object.keys(result).filter(k => k !== 'success').map(k => `${k}=${result[k]}`).join(', ')}`;
    } else if (result.error) {
      resultSummary = `Error: ${result.error}`;
    }

    chatHistory.push({ role: 'assistant', content: `Action: ${intent.action}. ${resultSummary}` });
    
    // Keep history manageable
    if (chatHistory.length > 10) chatHistory = chatHistory.slice(-10);

    if (result.error) {
       sendStatus('error', result.error);
    } else {
       sendStatus('success', "Action completed successfully.");
    }
    
    return { success: true, intent, result };
  } catch (error) {
    console.error('Error processing command:', error);
    sendStatus('error', error.message);
    return { success: false, error: error.message };
  }
});

ipcMain.on('close-window', () => {
  mainWindow.hide();
});
