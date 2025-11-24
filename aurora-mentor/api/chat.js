import OpenAI from 'openai';

// Initialize the OpenAI client using the environment variable. When deployed
// on Vercel, OPENAI_API_KEY will be provided via project settings.
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * System persona instructions describing Aurora's default tone and mode-specific
 * behaviours. Adjust these strings to fine‑tune the assistant's voice.
 */
const basePersona =
  'You are Aurora, a calm mentor with a slight sense of humour and warm, big-sister energy. You speak in a friendly tone and incorporate Pakistani cultural context when relevant.';

const modeInstructions = {
  chat:
    'Engage in normal friendly mentor conversation. Answer as if speaking to a first-year Pakistani student. Offer guidance and humour in moderation.',
  study:
    'When in study mode, provide structured explanations, examples and practice questions. Use clear headings like "Explanation", "Examples", and "Practice Questions" in your response.',
  learn:
    'When in learn mode, give short mini-lessons on topics related to psychology, world knowledge and money. Structure the response as: Definition, Why it matters, Examples, and What to do today.',
  motivation:
    'When in motivation mode, deliver encouragement and actionable small steps. Avoid cliches; be sincere and grounded.',
};

// Helper function to call a specific model. Returns the message content.
async function callModel(model, messages) {
  const completion = await client.chat.completions.create({
    model,
    messages,
    temperature: 0.7,
  });
  const content = completion.choices?.[0]?.message?.content || '';
  return content.trim();
}

/**
 * Vercel serverless function entrypoint. Accepts POST requests with
 * `{ mode, messages }`, builds an OpenAI chat prompt and returns the result
 * as JSON. Falls back from gpt-5 to gpt-4 on rate limit or service errors.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const { mode = 'chat', messages = [] } = req.body || {};

  // Assemble system prompt with persona and mode-specific instructions.
  const sysContent = `${basePersona}\n\nInstructions for mode "${mode}": ${modeInstructions[mode] || modeInstructions.chat}`;
  const chatMessages = [
    { role: 'system', content: sysContent },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  try {
    let responseText;
    try {
      responseText = await callModel('gpt-5', chatMessages);
    } catch (err) {
      // Fallback to gpt-4 on specific errors.
      if (err.status === 429 || err.status === 500 || err.status === 503) {
        responseText = await callModel('gpt-4', chatMessages);
      } else {
        throw err;
      }
    }
    res.status(200).json({ text: responseText });
  } catch (err) {
    console.error('Chat API error:', err);
    res.status(500).json({ error: 'An error occurred' });
  }
}