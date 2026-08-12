require('dotenv').config();
const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');

const client = new OpenAI({
  baseURL: process.env.LLM_BASE_URL,
  apiKey: process.env.LLM_API_KEY
});

const prompt = fs.readFileSync(
  path.join(__dirname, '../../prompts/classify-v1.md'),
  'utf8'
);

async function classify(text) {
  const res = await client.chat.completions.create({
    model: process.env.LLM_MODEL,
    temperature: 0,
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: JSON.stringify(text) }
    ]
  });
  return res.choices[0].message.content;
}

module.exports = { classify };
