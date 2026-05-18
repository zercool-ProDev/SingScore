// api/analyze.js — Vercel Serverless Function
// Calls Claude to provide song-specific AI worship insights
// Requires: ANTHROPIC_API_KEY environment variable set in Vercel dashboard

module.exports = async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // CORS headers for local dev
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'ANTHROPIC_API_KEY is not set. Add it in your Vercel project environment variables.'
    });
  }

  const {
    title,
    artist,
    key,
    bpm,
    lyrics,
    highestNote,
    syncopation,
    leapFrequency,
    score,
  } = req.body || {};

  if (!title && !key) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const syncoMap    = { minimal: 'straight-ahead rhythm', moderate: 'moderate syncopation', heavy: 'heavy syncopation' };
  const leapMap     = { stepwise: 'mostly stepwise melody', occasional: 'occasional melodic leaps', frequent: 'frequent large melodic leaps' };
  const syncoLabel  = syncoMap[syncopation]    ?? syncopation;
  const leapLabel   = leapMap[leapFrequency]   ?? leapFrequency;

  const prompt = `You are a worship music consultant and vocal coach who specializes in congregational engagement. You speak directly, practically, and like a peer — not like an AI assistant.

A worship leader has analyzed a song using SingScore and needs your expert take.

Song Information:
- Title: "${title || 'Unknown'}" by ${artist || 'Unknown'}
- Key: ${key || 'unknown'} Major
- Tempo: ${bpm ? bpm + ' BPM' : 'not specified'}
- Highest vocal note in melody: ${highestNote || 'not specified'}
- Rhythmic feel: ${syncoLabel}
- Melodic movement: ${leapLabel}
- Chorus/hook lyrics: ${lyrics ? `"${lyrics.slice(0, 300)}"` : '(not provided)'}
- Overall singability score: ${score}/100

Your task:
1. If you recognize this specific song, mention what you know about its congregational reputation and known challenges.
2. Identify the single most important singability issue for this song in this key.
3. Give ONE specific, actionable recommendation — be concrete (e.g., "Capo 2 in E brings the peak note from G4 to F4 and keeps the guitar-friendly chord shapes" rather than "consider transposing").

Write 3–5 sentences. No bullet points. No "Great question!" or filler. Speak directly to the worship leader as a peer.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 350,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error('Anthropic API error:', response.status, errBody);
      return res.status(502).json({ error: 'Upstream API error' });
    }

    const data = await response.json();
    const text = data.content
      ?.filter(b => b.type === 'text')
      .map(b => b.text)
      .join('\n')
      .trim() ?? '';

    if (!text) {
      return res.status(502).json({ error: 'Empty response from AI' });
    }

    return res.status(200).json({ insight: text });

  } catch (err) {
    console.error('API handler error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
