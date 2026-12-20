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

const gdeltCache = new Map();
let gdeltLastRequestAt = 0;
let gdeltQueue = Promise.resolve();
const liveSearchStopwords = new Set([
  'aber','alle','als','also','am','an','auch','auf','aus','bei','bis','bitte','das','dass','dabei','dafür','dann','dein','deine','dem','den','der','des','die','dies','diese','diesem','dieser','doch','dort','du','durch','ein','eine','einem','einen','einer','eines','er','es','etwas','für','gegen','haben','hat','heute','hier','ich','im','in','ist','ja','jetzt','kann','kein','keine','können','man','mehr','mein','mit','muss','müssen','nach','nicht','nichts','noch','oder','ohne','sehr','sein','seine','seit','sich','sie','sind','so','soll','über','um','und','uns','unter','vom','von','vor','war','waren','was','weil','welche','wer','wie','wird','wo','zu','zum','zur','aktuell','aktuelle','aktueller','aktuellen','aktuellste','aktuellsten','neueste','neuesten','neuster','neustes','gerade','momentan','derzeit','live','news','nachrichten','eilmeldung','informationen','information','info','gibt','zum','the','and','are','for','from','how','is','it','of','on','or','that','this','to','was','what','when','where','who','with','you'
]);
function wantsLiveSources(text) {
  return /\b(aktuell\w*|neu(e|est)\w*|heute|gestern|morgen|gerade|jetzt|momentan|derzeit|live|breaking|nachrichten|news|eilmeldung|was passiert|passiert gerade|diese woche|letzte[nr]? news|stand (?:vom|von)|preisentwicklung|aktueller stand|wer ist aktuell|amtierende|präsident|kanzler|bürgermeister|minister|regierung|version|veröffentlicht|neue gesetz|gesetzeslage|202[6-9])\b/i.test(text);
}
function makeLiveSearchQuery(text) {
  const tokens = (String(text).toLocaleLowerCase('de').match(/[\p{L}\p{N}][\p{L}\p{N}-]{2,}/gu) || [])
    .filter(word => !liveSearchStopwords.has(word) && !/^20\d\d$/.test(word));
  return [...new Set(tokens)].slice(0, 4).join(' ');
}
async function requestGdeltContext(query) {
  const cacheKey = query.toLocaleLowerCase('de');
  const cached = gdeltCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 90_000) return cached.articles;
  const run = async () => {
    const wait = Math.max(0, 5_200 - (Date.now() - gdeltLastRequestAt));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    gdeltLastRequestAt = Date.now();
    const url = new URL('https://api.gdeltproject.org/api/v2/context/context');
    url.searchParams.set('query', query);
    url.searchParams.set('mode', 'artlist');
    url.searchParams.set('format', 'json');
    url.searchParams.set('maxrecords', '8');
    url.searchParams.set('timespan', '72h');
    url.searchParams.set('sort', 'DateDesc');
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json', 'User-Agent': 'LogicX/1.0 (free news context search)' },
      signal: AbortSignal.timeout(12_000)
    });
    if (!response.ok) throw new Error('GDELT HTTP ' + response.status);
    const data = await response.json();
    const articles = (Array.isArray(data.articles) ? data.articles : []).map(article => {
      let href = '';
      try { const parsed = new URL(article.url); if (parsed.protocol === 'https:') href = parsed.href; } catch {}
      return {
        title: String(article.title || '').slice(0, 240),
        url: href,
        domain: String(article.domain || '').slice(0, 100),
        seen: String(article.seendate || article.seenDate || article.date || '').slice(0, 30),
        context: String(article.context || article.sentence || article.snippet || '').slice(0, 1600)
      };
    }).filter(article => article.title && article.url && article.context);
    gdeltCache.set(cacheKey, { at: Date.now(), articles });
    if (gdeltCache.size > 200) { const firstKey = gdeltCache.keys().next().value; if (firstKey) gdeltCache.delete(firstKey); }
    return articles;
  };
  const task = gdeltQueue.then(run, run);
  gdeltQueue = task.catch(() => []);
  return task;
}

app.get('/health', (_req, res) => res.json({ ok: true, service: 'LogicX API', hosting: 'free' }));

app.get('/api/status', (_req, res) => {
  res.json({ configured: Boolean(apiKey), model, webSearchAvailable: false, freeHosting: true });
});

app.get('/privacy', (_req, res) => {
  res.type('html').send(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Datenschutzhinweise – LogicX</title><style>body{font:16px/1.65 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;background:#07142e;color:#edf6ff}h1,h2{color:#8de5ff}</style><h1>Datenschutzhinweise – LogicX</h1><p><strong>Entwurf – vor Veröffentlichung vervollständigen und rechtlich prüfen.</strong></p><h2>Verantwortlicher</h2><p>[Name/Firma und Anschrift ergänzen] · [Kontakt-E-Mail ergänzen]</p><h2>Chat-Inhalte</h2><p>Unterhaltungen werden lokal auf dem Gerät gespeichert. Beim Senden wird der zur Antwort nötige Gesprächsverlauf an diesen LogicX-Server übertragen und zur Antwort an Google Gemini weitergegeben. LogicX speichert Chat-Inhalte nicht dauerhaft in einer Chat-Datenbank. Google verarbeitet Anfragen nach den Bedingungen des verwendeten Gemini-Dienstes.</p><h2>Technische Daten</h2><p>Der Server verarbeitet IP-Adressen kurzzeitig zur Missbrauchs- und Ratenbegrenzung. Der Hostinganbieter kann eigene technische Protokolle führen; hierzu sind Anbieterangaben und Aufbewahrungsfristen zu ergänzen.</p><h2>API-Schlüssel</h2><p>Der Betreiber hinterlegt den Gemini-API-Schlüssel als geheime Servervariable. Er wird nicht an die App ausgeliefert.</p><h2>Aktuelle Suche</h2><p>Bei Fragen mit erkennbarem aktuellem Bezug werden aus der letzten Frage wenige Suchbegriffe an die kostenlose GDELT Context-Suche übermittelt. GDELT liefert aktuelle Nachrichten-Auszüge, Titel und Quelllinks aus beobachteten Medien. Es werden nicht alle Webseiten erfasst. Suchbegriffe können dabei an GDELT übertragen werden.</p><h2>Aktualität</h2><p>Die kostenlose Version hat keine Live-Websuche. Antworten können veraltet sein.</p><h2>Rechte</h2><p>Vor Veröffentlichung Angaben zu Datenschutzrechten, Beschwerdestelle und Kontakt ergänzen. Diese Vorlage ist keine Rechtsberatung.</p></html>`);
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

  const lastUserMessage = [...messages].reverse().find(message => message.role === 'user')?.content || '';
  const liveSearchRequested = wantsLiveSources(lastUserMessage);
  let liveArticles = [];
  let liveSearchFailed = false;
  if (liveSearchRequested) {
    const liveQuery = makeLiveSearchQuery(lastUserMessage);
    if (liveQuery) {
      try { liveArticles = await requestGdeltContext(liveQuery); }
      catch (error) { console.error('GDELT live search failed:', error.message); liveSearchFailed = true; }
    }
  }
  const liveSourceContext = liveSearchRequested
    ? liveArticles.length
      ? [
          'AKTUELLE INTERNET-QUELLEN (GDELT CONTEXT 2.0; nur die letzten 72 Stunden; Auszüge können unvollständig sein):',
          ...liveArticles.map((article, index) => '[' + (index + 1) + '] ' + article.title + ' | ' + article.domain + ' | GDELT gesehen: ' + article.seen + '\nAUSZUG: ' + article.context + '\nURL: ' + article.url),
          'Verwende diese Quellen nur, wenn sie wirklich zur Frage passen. Belege aktuelle Aussagen mit [Nummer]. Unterscheide Veröffentlichungs-/Erfassungszeit und Ereigniszeit. Wenn die Auszüge keine ausreichende Antwort erlauben, sage das klar und spekuliere nicht. Behaupte nicht, das ganze Internet durchsucht zu haben.'
        ].join('\n\n')
      : 'Eine Live-News-Suche über GDELT wurde versucht, aber es wurden keine passenden Textauszüge gefunden' + (liveSearchFailed ? ' oder der kostenlose Dienst war gerade nicht erreichbar.' : '.') + ' Behaupte nicht, aktuelle Informationen verifiziert zu haben; sage offen, dass du es nicht live bestätigen konntest.'
    : '';
  const input = [
    'Du bist LogicX, ein hilfreicher und zuverlässiger KI-Assistent. Antworte in der Sprache der Nutzerin oder des Nutzers. Erkläre verständlich. Wenn du etwas nicht sicher weißt, sage das offen. Erfinde keine Quellen oder aktuellen Fakten. Du hast ohne die unten angeführten Live-Quellenauszüge keinen Live-Webzugriff.',
    liveSourceContext,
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
    const sources = liveArticles.map(article => ({ title: article.title, url: article.url, domain: article.domain, seen: article.seen })).concat(liveSearchRequested && liveArticles.length ? [{ title: 'GDELT Project – internationale Nachrichtenbeobachtung', url: 'https://www.gdeltproject.org/', domain: 'gdeltproject.org', seen: '' }] : []);
    return res.json({ content: answer, model, webSearch: liveSearchRequested, sources });
  } catch (error) {
    console.error('Gemini request failed:', error.message);
    return res.status(502).json({ error: 'LogicX konnte den KI-Dienst nicht erreichen. Bitte versuche es später erneut.' });
  }
});

app.listen(port, '0.0.0.0', () => console.log(`LogicX API listening on port ${port}`));
