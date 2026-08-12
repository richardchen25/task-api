const { z } = require('zod');

const InputSchema = z.object({
  text: z.string().min(1).max(2000)
});

const OutputSchema = z.object({
  category: z.enum(['bug', 'feature', 'chore', 'docs', 'other']),
  urgency: z.enum(['low', 'normal', 'high']),
  confidence: z.number().min(0).max(1),
  reason: z.string()
});

module.exports = { InputSchema, OutputSchema };
