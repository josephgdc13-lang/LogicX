import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 8787);
const apiKey = process.env.GEMINI_API_KEY || '';
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const parsedDailyLimit = Number.parseInt(process.env.MAX_DAILY_GEMINI_REQUESTS || '50', 10);
const dailyLimit = Number.isFinite(parsedDailyLimit) && parsedDailyLimit > 0 ? parsedDailyLimit : 50;
const buckets = new Map();
let day = new Date().toISOString().slice(0, 10);
let dailyCount = 0;

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN || '*', methods: ['GET', 'POST'], allowedHeaders: ['Content-Type'] }));
app.use(express.json({ limit: '100kb' }));

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
app.use(express.static(publicDir));

function rateLimit(req, res, next) {
  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  let bucket = buckets.get(ip);
  if (!bucket || now - bucket.start > 60_000) {
    bucket = { start: now, count: 0 };
    buckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > 12) return res.status(429).json({ error: 'Zu viele Anfragen. Bitte versuche es in einer Minute erneut.' });
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) if (now - value.start > 60_000) buckets.delete(key);
  }
  next();
}

function reserveDailyRequest() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dailyCount = 0; }
  if (dailyCount >= dailyLimit) return false;
  dailyCount += 1;
  return true;
}

app.get('/health', (_req, res) => res.json({ ok: true, service: 'LogicX API', hosting: 'free' }));

app.get('/api/status', (_req, res) => {
  res.json({ configured: Boolean(apiKey), model, webSearchAvailable: false, freeHosting: true });
});

app.get('/privacy', (_req, res) => {
  res.type('html').send(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Datenschutzhinweise – LogicX</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;background:#07142e;color:#edf6ff}h1,h2{color:#8de5ff}</style><h1>Datenschutzhinweise – LogicX</h1><p><strong>Entwurf – vor Veröffentlichung vervollständigen und rechtlich prüfen.</strong></p><h2>Verantwortlicher</h2><p>[Name/Firma und Anschrift ergänzen] · [Kontakt-E-Mail ergänzen]</p><h2>Chat-Inhalte</h2><p>Unterhaltungen werden lokal auf dem Gerät gespeichert. Beim Senden wird der zur Antwort nötige Gesprächsverlauf an diesen LogicX-Server übertragen und zur Antwort an Google Gemini weitergegeben. LogicX speichert Chat-Inhalte nicht dauerhaft in einer Chat-Datenbank. Google verarbeitet Anfragen nach den Bedingungen des verwendeten Gemini-Dienstes.</p><h2>Technische Daten</h2><p>Der Server verarbeitet IP-Adressen kurzzeitig zur Missbrauchs- und Ratenbegrenzung. Der Hostinganbieter kann eigene technische Protokolle führen; hierzu sind Anbieterangaben und Aufbewahrungsfristen zu ergänzen.</p><h2>API-Schlüssel</h2><p>Der Betreiber hinterlegt den Gemini-API-Schlüssel als geheime Servervariable. Er wird nicht an die App ausgeliefert.</p><h2>Aktualität</h2><p>Die kostenlose Version hat keine Live-Websuche. Antworten können veraltet sein.</p><h2>Rechte</h2><p>Vor Veröffentlichung Angaben zu Datenschutzrechten, Beschwerdestelle und Kontakt ergänzen. Diese Vorlage ist keine Rechtsberatung.</p></html>`);
});

app.post('/api/chat', rateLimit, async (req, res) => {
  const messages = req.body?.messages;
  if (req.body?.webSearch === true) {
    return res.status(403).json({ error: 'Live-Websuche ist in dieser kostenlosen Version nicht aktiviert.' });
  }
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 30) {
    return res.status(400).json({ error: 'Der Nachrichtenverlauf ist ungültig oder zu lang.' });
  }

  const lines = [];
  let hasUserMessage = false;
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
      return res.status(400).json({ error: 'Eine Nachricht im Verlauf ist ungültig.' });
    }
    const content = message.content.trim();
    if (!content || content.length > 12_000) return res.status(413).json({ error: 'Eine Nachricht ist leer oder zu lang.' });
    if (message.role === 'user') hasUserMessage = true;
    lines.push(`${message.role === 'user' ? 'NUTZER' : 'LOGICX'}: ${content}`);
  }
  if (!hasUserMessage) return res.status(400).json({ error: 'Bitte schreibe zuerst eine Nachricht.' });
  if (!apiKey) return res.status(503).json({ error: 'LogicX ist noch nicht eingerichtet. Der Betreiber muss GEMINI_API_KEY als geheime Servervariable hinterlegen.' });
  if (!reserveDailyRequest()) return res.status(429).json({ error: 'Das tägliche LogicX-Limit ist erreicht. Bitte versuche es morgen erneut.' });

  const input = [
    'Du bist LogicX, ein hilfreicher und zuverlässiger KI-Assistent. Antworte in der Sprache der Nutzerin oder des Nutzers. Erkläre verständlich. Wenn du etwas nicht sicher weißt, sage das offen. Erfinde keine Quellen oder aktuellen Fakten. Du hast keinen Live-Webzugriff und darfst nicht behaupten, aktuelle Webseiten geprüft zu haben.',
    '',
    ...lines,
    '',
    'Antworte auf die letzte Nutzernachricht.'
  ].join('\n');

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ model, input, store: false }),
      signal: AbortSignal.timeout(90_000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error('Gemini API returned HTTP', response.status);
      if (response.status === 429) return res.status(429).json({ error: 'Das kostenlose Gemini-Nutzungslimit wurde erreicht.' });
      if (response.status === 401 || response.status === 403) return res.status(502).json({ error: 'Der Gemini-Schlüssel oder die Freigabe wurde vom Anbieter nicht akzeptiert.' });
      return res.status(502).json({ error: 'Der KI-Anbieter konnte gerade nicht antworten.' });
    }
    const answer = typeof data.output_text === 'string'
      ? data.output_text.trim()
      : (Array.isArray(data.steps) ? data.steps.filter(step => step.type === 'model_output').flatMap(step => step.content || []).filter(block => block.type === 'text').map(block => block.text || '').join('\n').trim() : '');
    if (!answer) return res.status(502).json({ error: 'Der KI-Anbieter hat keine Textantwort zurückgegeben.' });
    return res.json({ content: answer, model, webSearch: false, sources: [] });
  } catch (error) {
    console.error('Gemini request failed:', error.message);
    return res.status(502).json({ error: 'LogicX konnte den KI-Dienst nicht erreichen. Bitte versuche es später erneut.' });
  }
});

app.listen(port, '0.0.0.0', () => console.log(`LogicX API listening on port ${port}`));
