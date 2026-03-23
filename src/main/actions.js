import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { shell } from 'electron';
import { smartMatch } from './brain.js';

const LOCATIONS = {
  downloads: path.join(os.homedir(), 'Downloads'),
  desktop: path.join(os.homedir(), 'Desktop'),
  documents: path.join(os.homedir(), 'Documents'),
  current: os.homedir()
};

export async function handleAction(intent) {
  const { action, filename, location, target_name, target_location, filters } = intent;
  const baseDir = LOCATIONS[location] || LOCATIONS.current;

  try {
    switch (action) {
      case 'search':
        return await searchFiles(baseDir, filename, filters, true);
      case 'open':
        return await openFile(baseDir, filename);
      case 'rename':
        return await renameFile(baseDir, filename, target_name);
      case 'move':
        return await moveFile(baseDir, filename, target_location);
      case 'delete':
        return await deleteFile(baseDir, filename);
      case 'get_metadata':
        return await getMetadata(baseDir, filename);
      default:
        throw new Error(`Unsupported action: ${action}`);
    }
  } catch (error) {
    return { error: error.message };
  }
}

async function searchFiles(dir, query, filters, checkCommon = false) {
  const searchDirs = [dir];
  if (checkCommon) {
    if (!searchDirs.includes(LOCATIONS.downloads)) searchDirs.push(LOCATIONS.downloads);
    if (!searchDirs.includes(LOCATIONS.desktop)) searchDirs.push(LOCATIONS.desktop);
    if (!searchDirs.includes(LOCATIONS.documents)) searchDirs.push(LOCATIONS.documents);
  }

  let allResults = [];

  for (const d of searchDirs) {
    try {
      const files = await fs.readdir(d);
      
      // 1. Try Simple Match first
      let results = files.filter(f => f.toLowerCase().includes(query.toLowerCase().split(' ')[0]));

      // 2. If results are few, use Smart Match
      if (results.length < 5) {
        if (typeof global.sendStatus === 'function') {
           global.sendStatus('thought', `Deep searching for "${query}" across directories...`);
        }
        const bestMatches = await smartMatch(query, files);
        results = files.filter(f => bestMatches.includes(f));
      }

      if (filters && filters.length > 0) {
        results = results.filter(f => filters.some(ext => f.toLowerCase().endsWith(ext.toLowerCase())));
      }
      
      allResults.push(...results.map(f => ({ name: f, path: path.join(d, f) })));
    } catch (error) {
      console.error(`Failed to search ${d}:`, error.message);
    }
  }

  // Deduplicate
  const unique = [];
  const map = new Map();
  for (const item of allResults) {
    if (!map.has(item.path)) {
      map.set(item.path, true);
      unique.push(item);
    }
  }
  return unique;
}

async function openFile(dir, filename) {
  const filePath = await findExactOrBestMatch(dir, filename);
  if (!filePath) return { error: "File not found" };
  await shell.openPath(filePath);
  return { success: true, path: filePath };
}

async function renameFile(dir, filename, newName) {
  const oldPath = await findExactOrBestMatch(dir, filename);
  if (!oldPath) return { error: "File not found" };
  
  const ext = path.extname(oldPath);
  const newPath = path.join(path.dirname(oldPath), newName + (newName.includes('.') ? '' : ext));
  
  await fs.rename(oldPath, newPath);
  return { success: true, from: oldPath, to: newPath };
}

async function moveFile(dir, filename, targetDir) {
  const sourcePath = await findExactOrBestMatch(dir, filename);
  if (!sourcePath) return { error: "File not found" };

  const finalTargetDir = LOCATIONS[targetDir] || targetDir;
  const targetPath = path.join(finalTargetDir, path.basename(sourcePath));

  try {
    // 1. Try standard rename
    await fs.rename(sourcePath, targetPath);
    return { success: true, from: sourcePath, to: targetPath };
  } catch (error) {
    // 2. Fallback for cross-device moves (EXDEV)
    if (error.code === 'EXDEV') {
      try {
        await fs.copyFile(sourcePath, targetPath);
        await fs.unlink(sourcePath);
        return { success: true, from: sourcePath, to: targetPath, fallback: true };
      } catch (copyError) {
        throw new Error(`Cross-device move failed: ${copyError.message}`);
      }
    }
    throw error;
  }
}

async function deleteFile(dir, filename) {
  const filePath = await findExactOrBestMatch(dir, filename);
  if (!filePath) return { error: "File not found" };
  await shell.trashItem(filePath);
  return { success: true, path: filePath };
}

async function getMetadata(dir, filename) {
  const filePath = await findExactOrBestMatch(dir, filename);
  if (!filePath) return { error: "File not found" };
  const stats = await fs.stat(filePath);
  return {
    success: true,
    name: path.basename(filePath),
    size: stats.size,
    created: stats.birthtime,
    modified: stats.mtime
  };
}

async function findExactOrBestMatch(dir, filename) {
  // 1. If absolute path provided, check existence
  if (path.isAbsolute(filename)) {
    try { 
      await fs.access(filename); 
      return filename; 
    } catch(e) {
      // Path doesn't exist? Check the parent folder for a similar name
      const parentDir = path.dirname(filename);
      const baseName = path.basename(filename);
      try {
        const files = await fs.readdir(parentDir);
        const match = files.find(f => f.toLowerCase().includes(baseName.toLowerCase().split(' ')[0]));
        if (match) return path.join(parentDir, match);
      } catch (err) {}
    }
  }

  // 2. Candidate folders
  const checkDirs = [dir];
  const common = [LOCATIONS.downloads, LOCATIONS.desktop, LOCATIONS.documents];
  common.forEach(c => { if (!checkDirs.includes(c)) checkDirs.push(c); });

  // 3. Search Loop
  for (const d of checkDirs) {
    try {
      const files = await fs.readdir(d);
      // Try exact match, then includes, then smart match hint
      const match = files.find(f => f.toLowerCase() === filename.toLowerCase()) 
                  || files.find(f => f.toLowerCase().includes(filename.toLowerCase()))
                  || files.find(f => filename.toLowerCase().includes(f.toLowerCase().split('.')[0]));
      
      if (match) return path.join(d, match);
    } catch (e) {}
  }

  return null;
}
