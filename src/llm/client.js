require('dotenv').config();
const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');
const { OutputSchema } = require('./schema');

const client = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY
});

const PROMPT_VERSION = 'classify-v1';

const systemPrompt = fs.readFileSync(
  path.join(__dirname, `../../prompts/${PROMPT_VERSION}.md`),
  'utf8'
);

function extractJson(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  return candidate.slice(start, end + 1);
}

async function callModel(text, extraMessages = []) {
  const res = await client.chat.completions.create({
    model: process.env.LLM_MODEL,
    temperature: 0,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: JSON.stringify(text) },
      ...extraMessages
    ]
  });
  return res.choices[0].message.content;
}

function parseAndValidate(raw) {
  const jsonText = extractJson(raw);
  if (!jsonText) return { ok: false, error: 'No JSON object found in model output' };

  let obj;
  try {
    obj = JSON.parse(jsonText);
  } catch (err) {
    return { ok: false, error: `JSON parse failed: ${err.message}` };
  }

  const result = OutputSchema.safeParse(obj);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    return { ok: false, error: `Schema validation failed — ${details}` };
  }
  return { ok: true, data: result.data };
}

async function classifyWithRepair(text) {
  const first = await callModel(text);
  const firstResult = parseAndValidate(first);
  if (firstResult.ok) return { ok: true, data: firstResult.data, repairs: 0 };

  const repairMessages = [
    { role: 'assistant', content: first },
    { role: 'user', content: `Your previous answer was rejected for this reason: ${firstResult.error}. Return only corrected JSON matching the schema. No prose, no code fences.` }
  ];

  const second = await callModel(text, repairMessages);
  const secondResult = parseAndValidate(second);
  if (secondResult.ok) return { ok: true, data: secondResult.data, repairs: 1 };

  return { ok: false, error: secondResult.error, raw: second, repairs: 1 };
}

function quarantine(entry) {
  fs.mkdirSync('logs', { recursive: true });
  fs.appendFileSync('logs/quarantine.jsonl', JSON.stringify(entry) + '\n');
}

module.exports = {
  PROMPT_VERSION,
  callModel,
  parseAndValidate,
  classifyWithRepair,
  quarantine
};
