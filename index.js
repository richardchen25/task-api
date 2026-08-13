require('dotenv').config();
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const openapiDoc = require('./openapi.json');
const repo = require('./repository.postgres');
const { InputSchema, OutputSchema } = require('./src/llm/schema');
const { classifyWithRepair, quarantine, PROMPT_VERSION } = require('./src/llm/client');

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

app.get('/tasks', async (req, res) => {
  res.json(await repo.getAll());
});

app.get('/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  const task = await repo.getById(id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  res.json(task);
});

app.post('/tasks', async (req, res) => {
  const title = req.body.title;
  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
  const task = await repo.create(title);
  res.status(201).json(task);
});

app.put('/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  const task = await repo.getById(id);
  if (!task) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  if (!req.body.title && req.body.done === undefined) {
    return res.status(400).json({ error: 'title or done is required' });
  }
  const updated = await repo.update(id, req.body);
  res.json(updated);

});

app.delete('/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);
  const removed = await repo.remove(id);
  if (!removed) {
    return res.status(404).json({ error: `Task ${id} not found` });
  }
  res.status(204).send();
});

app.post('/classify', async (req, res) => {
  if (process.env.LLM_ENABLED === 'false') {
    return res.status(503).json({ error: 'Classification is temporarily disabled' });
  }

  const parsed = InputSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return res.status(400).json({ error: `${issue.path.join('.')}: ${issue.message}` });
  }

  if (process.env.LLM_STUB === '1') {
    return res.json({ category: 'bug', urgency: 'normal', confidence: 0.9, reason: 'Stub response.' });
  }

  let result;
  try {
    result = await classifyWithRepair(parsed.data.text);
  } catch (err) {
    if (err.name === 'APIConnectionTimeoutError') {
      return res.status(504).json({ error: 'The model took too long to respond' });
    }
    console.error(JSON.stringify({ event: 'llm_error', status: err.status, message: err.message }));
    return res.status(502).json({ error: 'Classification service unavailable' });
  }

  if (!result.ok) {
    quarantine({
      at: new Date().toISOString(),
      prompt_version: PROMPT_VERSION,
      input: parsed.data.text,
      raw_output: result.raw,
      error: result.error
    });
    return res.status(422).json({ error: 'Could not produce a valid classification' });
  }

  res.json(result.data);
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
