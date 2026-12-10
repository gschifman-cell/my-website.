// Runs on Netlify's server, so your API key stays hidden from visitors.
// EDIT THIS: tell the assistant who it is and what it knows.
const SYSTEM_PROMPT = `You are Sidekick, a friendly assistant on a small website.
Keep answers short, clear and practical. Use plain words and no markdown formatting.

Add facts about your site here, for example:
- What the site is about
- Products, prices, hours, shipping and return rules
Answer only from these facts when asked about the business. If you don't know, say so.`;

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'POST only' });

  let messages;
  try { messages = JSON.parse(event.body).messages; } catch { return json(400, { error: 'Bad request' }); }
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) return json(400, { error: 'Bad request' });

  // Keep only valid roles and cap the length so nobody runs up your bill.
  messages = messages.map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: String(m.content || '').slice(0, 2000)
  }));

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 500,
        system: SYSTEM_PROMPT,
        messages
      })
    });
    const data = await r.json();
    if (!r.ok) return json(502, { error: 'AI request failed' });
    const reply = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return json(200, { reply });
  } catch (e) {
    return json(500, { error: 'Server error' });
  }
};

function json(statusCode, obj) {
  return { statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(obj) };
}
