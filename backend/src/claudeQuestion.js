const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function askClaude(secretWord, question) {
  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 64,
    system: [
      {
        type: 'text',
        text: `You are the referee of a word-guessing game. The secret word is "${secretWord}". Answer questions about it with only one of: Yes, No, or Don't Know. Respond in JSON format: {"answer": "Yes" | "No" | "Don't Know"}`,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: question }],
  });

  const text = response.content[0]?.text;
  if (!text) throw new Error('Empty response from Claude');

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Claude returned non-JSON response');
  }

  const valid = ['Yes', 'No', "Don't Know"];
  if (!valid.includes(parsed.answer)) {
    throw new Error(`Claude returned unexpected answer value: ${parsed.answer}`);
  }

  return parsed.answer;
}

module.exports = { askClaude };
