const path = require('path');
const fs = require('fs');

let db = null;
let dataDir = null;
let dbPath = null;

async function initDatabase(userDataPath) {
  dataDir = userDataPath;
  dbPath = path.join(dataDir, 'data.db');
  const imagesDir = path.join(dataDir, 'images');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
  }

  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs();

  // 从文件加载已有数据库，否则创建新的
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS clipboard_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('text', 'image')),
      content TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  saveToDisk();
  return db;
}

function saveToDisk() {
  if (db && dbPath) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  }
}

function addItem(type, content) {
  const now = new Date().toISOString();
  db.run(
    'INSERT INTO clipboard_history (type, content, created_at) VALUES (?, ?, ?)',
    [type, content, now]
  );
  saveToDisk();

  const result = db.exec('SELECT last_insert_rowid() as id');
  const id = result[0].values[0][0];
  return { id, type, content, pinned: 0, created_at: now };
}

function getAllItems(search) {
  let sql = 'SELECT * FROM clipboard_history';
  const params = [];

  if (search) {
    sql += ' WHERE type = ? AND content LIKE ?';
    params.push('text', `%${search}%`);
  }

  sql += ' ORDER BY pinned DESC, created_at DESC';

  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);

  const items = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    items.push(row);
  }
  stmt.free();
  return items;
}

function togglePin(id) {
  const stmt = db.prepare('SELECT pinned FROM clipboard_history WHERE id = ?');
  stmt.bind([id]);
  if (!stmt.step()) { stmt.free(); return; }
  const current = stmt.getAsObject().pinned;
  stmt.free();

  const newPinned = current === 1 ? 0 : 1;
  db.run('UPDATE clipboard_history SET pinned = ? WHERE id = ?', [newPinned, id]);
  saveToDisk();
}

function deleteItem(id) {
  const stmt = db.prepare('SELECT * FROM clipboard_history WHERE id = ?');
  stmt.bind([id]);
  if (!stmt.step()) { stmt.free(); return; }
  const item = stmt.getAsObject();
  stmt.free();

  if (item.type === 'image') {
    try {
      if (fs.existsSync(item.content)) {
        fs.unlinkSync(item.content);
      }
    } catch (_) { /* ignore */ }
  }

  db.run('DELETE FROM clipboard_history WHERE id = ?', [id]);
  saveToDisk();
}

function cleanExpired(retentionDays) {
  const cutoff = new Date(Date.now() - retentionDays * 86400000).toISOString();

  const stmt = db.prepare(
    "SELECT * FROM clipboard_history WHERE pinned = 0 AND created_at < ? AND type = 'image'"
  );
  stmt.bind([cutoff]);
  while (stmt.step()) {
    const item = stmt.getAsObject();
    try {
      if (fs.existsSync(item.content)) {
        fs.unlinkSync(item.content);
      }
    } catch (_) { /* ignore */ }
  }
  stmt.free();

  db.run('DELETE FROM clipboard_history WHERE pinned = 0 AND created_at < ?', [cutoff]);
  saveToDisk();
}

function getItemById(id) {
  const stmt = db.prepare('SELECT * FROM clipboard_history WHERE id = ?');
  stmt.bind([id]);
  if (!stmt.step()) { stmt.free(); return null; }
  const item = stmt.getAsObject();
  stmt.free();
  return item;
}

function getImagesDir() {
  return path.join(dataDir, 'images');
}

function getSettings() {
  const file = path.join(dataDir, 'settings.json');
  const defaults = { retentionDays: 3 };
  try {
    if (fs.existsSync(file)) {
      return { ...defaults, ...JSON.parse(fs.readFileSync(file, 'utf-8')) };
    }
  } catch (_) { /* ignore */ }
  return defaults;
}

function saveSettings(settings) {
  const file = path.join(dataDir, 'settings.json');
  fs.writeFileSync(file, JSON.stringify(settings, null, 2), 'utf-8');
}

module.exports = {
  initDatabase,
  addItem,
  getAllItems,
  togglePin,
  deleteItem,
  cleanExpired,
  getItemById,
  getImagesDir,
  getSettings,
  saveSettings
};
