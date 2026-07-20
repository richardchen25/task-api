const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapiDoc = require('./openapi.json');
const repo = require('./repository');

const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDoc));

app.get('/', (req, res) => {
  res.json({ name: 'Task API', version: '1.0', endpoints: ['/tasks'] });
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/tasks', (req, res) => {
  res.json(repo.getAll());
});

app.get('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = repo.getById(id);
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
  const task = repo.create(title);
  res.status(201).json(task);
});

app.put('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = repo.getById(id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  if (!req.body.title && req.body.done === undefined) {
    return res.status(400).json({ error: 'title or done is required' });
  }
  const updated = repo.update(id, req.body);
  res.json(updated);

});

app.delete('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const removed = repo.remove(id);
  if (!removed) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  res.status(204).send();
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
