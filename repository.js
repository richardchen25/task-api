const Database = require('better-sqlite3');
const db = new Database('tasks.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
  )
`);

const count = db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n;

if (count === 0) {
  const insert = db.prepare('INSERT INTO tasks (title, done) VALUES (?, ?)');
  insert.run("Do homework", 1);
  insert.run("Study for tests", 0);
  insert.run("Research", 1);
}

function getAll() {
  const rows = db.prepare('SELECT * FROM tasks').all();
  return rows.map(r => ({ id: r.id, title: r.title, done: Boolean(r.done) }));
}

function getById(id) {
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!row) return undefined;
  return { id: row.id, title: row.title, done: Boolean(row.done) };
}

function create(title) {
  const info = db.prepare('INSERT INTO tasks (title, done) VALUES (?, ?)').run(title, 0);
  return { id: info.lastInsertRowid, title: title, done: false };
}

function update(id, fields) {
  const task = getById(id);
  if (!task) {
    return undefined;
  }
  let newTitle = task.title;
  if (fields.title !== undefined) {
    newTitle = fields.title;
  }
  let newDone;
  if (fields.done !== undefined) {
    newDone = fields.done ? 1 : 0;
  } else {
    newDone = task.done ? 1 : 0;
  }
  db.prepare('UPDATE tasks SET title = ?, done = ? WHERE id = ?').run(newTitle, newDone, id);
  return { id: id, title: newTitle, done: Boolean(newDone) };
}

function remove(id) {
  const info = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  return info.changes > 0;
}

module.exports = { getAll, getById, create, update, remove };
