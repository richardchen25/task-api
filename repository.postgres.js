const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function getAll() {
  const result = await pool.query('SELECT * FROM tasks ORDER BY id');
  return result.rows;
}

async function getById(id) {
  const result = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
  return result.rows[0];
}

async function create(title) {
  const result = await pool.query(
    'INSERT INTO tasks (title, done) VALUES ($1, $2) RETURNING *',
    [title, false]
  );
  return result.rows[0];
}

async function update(id, fields) {
  const task = await getById(id);
  if (!task) {
    return undefined;
  }
  let newTitle = task.title;
  if (fields.title !== undefined) {
    newTitle = fields.title;
  }
  let newDone;
  if (fields.done !== undefined) {
    newDone = fields.done;
  } else {
    newDone = task.done;
  }
  const result = await pool.query(
    'UPDATE tasks SET title = $1, done = $2 WHERE id = $3 RETURNING *',
    [newTitle, newDone, id]
  );
  return result.rows[0];
}

async function remove(id) {
  const result = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
  return result.rowCount > 0;
}

module.exports = { getAll, getById, create, update, remove };
