const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapiDoc = require('./openapi.json');
const Database = require('better-sqlite3');
const db = new Database('tasks.db');

const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDoc));
const tasks = [
  { id: 1, title: "Do homework", done:  true},
  { id: 2, title: "Study for tests", done: false},
  { id: 3, title: "Research", done: true}
];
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

console.log(db.prepare('SELECT * FROM tasks').all());


app.get('/', (req, res) => {
  res.json({ name: 'Task API', version: '1.0', endpoints: ['/tasks'] });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/tasks', (req, res) => {
  res.json(tasks);
});

app.get('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = tasks.find(t => t.id === id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  res.json(task);
});

app.post('/tasks', (req, res) => {
  const title = req.body.title;
  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
  const newTask = { id: tasks.length + 1, title: title, done: false };
  tasks.push(newTask);
  res.status(201).json(newTask);
});

app.put('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = tasks.find(t => t.id === id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  if (!req.body.title && req.body.done === undefined) {
    return res.status(400).json({ error: 'title or done is required' });
  }
  if (req.body.title) {
    task.title = req.body.title;
  }
  if (req.body.done !== undefined) {
    task.done = req.body.done;
  }
  res.json(task);
});

app.delete('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const index = tasks.findIndex(t => t.id === id);
  if (index === -1) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  tasks.splice(index, 1);
  res.status(204).send();
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});