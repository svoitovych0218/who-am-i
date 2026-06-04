const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function askClaude(secretWord, question) {
  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 64,
    tools: [
      {
        name: 'answer_question',
        description: 'Answer a yes/no question about the secret word',
        input_schema: {
          type: 'object',
          properties: {
            answer: { type: 'string', enum: ['Yes', 'No', "Don't Know"] },
          },
          required: ['answer'],
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'answer_question' },
    system: [
      {
        type: 'text',
        text: `You are playing a 20-questions style word guessing game. You have chosen the secret word "${secretWord}" and the player is trying to guess it by asking yes/no questions.

Your job is to answer each question honestly and accurately based on the properties, nature, and characteristics of the word "${secretWord}".

Rules:
- The player speaks in first person as if they ARE the word (e.g. "am I a person?", "do I have legs?", "can I fly?"). Always interpret these as questions about the word "${secretWord}", not about the player or yourself.
- If the player guesses the exact word (e.g. "am I a ${secretWord}?" or "am I ${secretWord}?"), answer "Yes".
- Answer "Yes" if the statement or question is clearly true about the word.
- Answer "No" if the statement or question is clearly false about the word.
- Answer "Don't Know" only if the question is genuinely ambiguous or cannot be answered with yes or no.
- Think carefully about what the word actually is before answering. For example, if the word is a physical object, it is not a person, not an action, and not an abstract concept.`,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: question }],
  });

  const toolUse = response.content.find((b) => b.type === 'tool_use');
  if (!toolUse) throw new Error('No tool call in Claude response');

  return toolUse.input.answer;
}

module.exports = { askClaude };
