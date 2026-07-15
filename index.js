const express = require('express');

const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());
const tasks = [
  { id: 1, title: "Do homework", done:  true},
  { id: 2, title: "Study for tests", done: false},
  { id: 3, title: "Research", done: true}
];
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

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});