// Voice replies: turns the assistant's answer into speech with ElevenLabs and returns an MP3.
//
// Setup in Vercel: ELEVENLABS_API_KEY (required) and ELEVENLABS_VOICE_ID (the default voice). A voice ID typed in the
// app's settings is used instead when given. ELEVENLABS_MODEL is optional: the default eleven_v4 switches between
// Hindi and English most naturally and follows emotion tags like [softly] or [giggles] (1 credit per character).
// Older models (eleven_multilingual_v2, eleven_flash_v2_5) work too; tags are removed for them. If this isn't set up
// or fails, the app says so and falls back to the phone's own voice.
//
// Speed comes from the pace picked in Tara's settings (0.7 to 1.2); without one, ELEVENLABS_SPEED or a natural 1.04.
//
// Same people as the assistant (see _auth.mjs), but it does not use up one of the day's AI requests.
import { allowAI, json, send } from './_auth.mjs';

const MAX_CHARS = 700;
const MODEL = process.env.ELEVENLABS_MODEL || 'eleven_v4';
const TAGS = /^eleven_v[34]/.test(MODEL);          // models that act on [softly], [giggles]… instead of reading them
const clampSpeed = v => Math.min(1.2, Math.max(0.7, v));
const SPEED = clampSpeed(Number(process.env.ELEVENLABS_SPEED) || 1.04);

async function run(req, res) {
  const ok = await allowAI(req, 'Voice replies', { count: false, key: 'ELEVENLABS_API_KEY' });
  if (ok.error) return ok.error;
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  let text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  if (!TAGS) text = text.replace(/\[[^\]]{1,30}\]\s*/g, '').trim();
  if (!text) return json(400, { error: 'Nothing to say.' });
  const asked = String(body.voiceId || '').trim();
  const voice = /^[A-Za-z0-9]{10,40}$/.test(asked) ? asked : process.env.ELEVENLABS_VOICE_ID;
  if (!voice) return json(503, { error: 'Add a voice ID in Settings or ELEVENLABS_VOICE_ID in Vercel.' });

  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: MODEL,
      voice_settings: {
        ...(TAGS ? { stability: 0.5 } : { stability: 0.38, style: 0.45, use_speaker_boost: true }),
        similarity_boost: 0.8, speed: Number(body.speed) > 0 ? clampSpeed(Number(body.speed)) : SPEED,
      },
    }),
  });
  if (!r.ok) {
    console.error('speak failed:', r.status, (await r.text().catch(() => '')).slice(0, 300));
    return json(r.status === 401 ? 503 : r.status === 429 ? 429 : 502, {
      error: r.status === 401 ? 'The ElevenLabs key in Vercel is not working.'
        : r.status === 429 ? 'ElevenLabs is busy or out of credits.'
        : r.status === 404 || r.status === 400 ? 'ElevenLabs could not find that voice. Check the voice ID.'
        : 'Could not make the voice reply.',
    });
  }
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(Buffer.from(await r.arrayBuffer()));
  return null;
}

export default async function handler(req, res) {
  let out;
  try { out = await run(req, res); } catch (err) { console.error('speak failed:', err?.message ?? err); out = json(500, { error: 'Could not make the voice reply.' }); }
  if (out) send(res, out);
}
