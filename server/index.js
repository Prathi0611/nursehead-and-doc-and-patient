/**
 * BlueChip Healthcare server.
 *  - Serves the built portal from dist/ (after `npm run build`).
 *  - Provides /api/assistant for the staff help panel and the public homepage chat.
 *  - API keys are read from the project's .env file (or the environment) and never sent to the browser.
 *
 * Providers (set any one; Groq is preferred when present):
 *   GROQ_API_KEY     Groq key                (optional GROQ_MODEL)
 *   GEMINI_API_KEY   Google Gemini key       (optional GEMINI_MODEL)
 *   XAI_API_KEY      xAI key for Grok        (optional GROK_MODEL)
 *   PORT             default 8787
 */
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HELP_TOPICS } from '../src/help/helpGuide.js';
import { applyScopeGate, scopeRules } from './scope.js';
import { addRecord, isRecordFileName, listRecords, readRecordFile, withUrls } from './records.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

/** Reads KEY=value lines from the project's .env file. Values already set in the environment win. */
function loadDotEnv() {
  const file = path.join(ROOT, '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || line.trim().startsWith('#')) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) process.env[key] = raw.replace(/^["']|["']$/g, '');
  }
}
loadDotEnv();

const PORT = Number(process.env.PORT) || 8787;
const MAX_BODY = 32 * 1024;
const MAX_MESSAGE = 1000;
const MAX_HISTORY = 8;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 20;

const PROVIDERS = {
  groq: {
    label: 'Groq',
    key: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    url: 'https://api.groq.com/openai/v1/chat/completions',
  },
  gemini: {
    label: 'Gemini',
    key: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  },
  grok: {
    label: 'Grok',
    key: process.env.XAI_API_KEY,
    model: process.env.GROK_MODEL || 'grok-3-mini',
    url: 'https://api.x.ai/v1/chat/completions',
  },
};
const PREFERENCE = ['groq', 'gemini', 'grok'];

const configured = () =>
  PREFERENCE.filter((id) => PROVIDERS[id].key).map((id) => ({ id, label: PROVIDERS[id].label }));

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const PUBLIC_TOPIC_IDS = ['book', 'cancel', 'register-patient', 'pay', 'prescriptions', 'signin'];

/** System prompt: scope rules, then the guide the bot may use for this audience. */
function buildSystemPrompt(role) {
  if (role === 'public') {
    const info = HELP_TOPICS.filter((t) => PUBLIC_TOPIC_IDS.includes(t.id))
      .map((t) => `- ${t.title}: ${t.answer}`)
      .join('\n');
    return `You are the BlueChip Healthcare website assistant.\n\n${scopeRules('public')}\n\nWebsite guide:\n${info}`;
  }

  const topics = HELP_TOPICS.filter((t) => t.roles.includes('all') || t.roles.includes(role))
    .map((t) => `- ${t.title}: ${t.answer}`)
    .join('\n');
  return `You are the help assistant for the BlueChip Healthcare Management System portal.\n\n${scopeRules(role)}\n\nPortal guide for this role:\n${topics || '(no topics)'}`;
}

/** OpenAI-compatible chat endpoint (used by Groq and xAI Grok). */
async function callOpenAICompatible(provider, system, messages) {
  const res = await fetch(provider.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.key}` },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.3,
      max_tokens: 600,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `${provider.label} request failed (${res.status}).`);
  return (data.choices?.[0]?.message?.content || '').trim();
}

async function callGemini(provider, system, messages) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(provider.model)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': provider.key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      generationConfig: { maxOutputTokens: 600, temperature: 0.3 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini request failed (${res.status}).`);
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
}

async function callProvider(id, system, messages) {
  const provider = PROVIDERS[id];
  if (id === 'gemini') return callGemini(provider, system, messages);
  return callOpenAICompatible(provider, system, messages);
}

/** Simple per-visitor limit so the server key cannot be drained by one client. */
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_MAX;
}

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...SECURITY_HEADERS });
  res.end(JSON.stringify(body));
}

function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function cleanMessages(input) {
  if (!Array.isArray(input)) return null;
  const cleaned = input
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_MESSAGE) }))
    .filter((m) => m.content.length > 0)
    .slice(-MAX_HISTORY);
  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') return null;
  return cleaned;
}

async function handleAssistant(req, res) {
  if (rateLimited(req.socket.remoteAddress || 'unknown')) {
    return sendJson(res, 429, { error: 'Too many questions in a short time. Please wait a minute and try again.' });
  }

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (error) {
    return sendJson(res, 400, { error: error.message || 'Invalid request.' });
  }

  const messages = cleanMessages(body.messages);
  if (!messages) return sendJson(res, 400, { error: 'Send the conversation ending with a user question.' });

  const available = configured();
  if (available.length === 0) {
    return sendJson(res, 503, { error: 'The AI assistant is not configured on the server yet.' });
  }

  const chosen = available.find((p) => p.id === body.provider) || available[0];
  const role = typeof body.role === 'string' ? body.role.slice(0, 20) : '';
  const system = buildSystemPrompt(role);

  try {
    const raw = await callProvider(chosen.id, system, messages);
    if (!raw) throw new Error('The assistant returned an empty answer.');
    const answer = applyScopeGate(raw, role);
    return sendJson(res, 200, { answer, provider: chosen.label });
  } catch (error) {
    console.error(`[assistant] ${chosen.label}: ${error.message}`);
    return sendJson(res, 502, {
      error: 'The AI assistant could not answer right now. Please try again.',
      detail: String(error.message || '').slice(0, 300),
    });
  }
}

/** Picks one department from the hospital's list for a patient's reason for visit. */
async function handleDepartment(req, res) {
  if (rateLimited(req.socket.remoteAddress || 'unknown')) {
    return sendJson(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });
  }

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (error) {
    return sendJson(res, 400, { error: error.message || 'Invalid request.' });
  }

  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
  const departments = Array.isArray(body.departments)
    ? body.departments.filter((d) => typeof d === 'string' && d.length <= 60).slice(0, 20)
    : [];
  if (!reason || departments.length === 0) {
    return sendJson(res, 400, { error: 'Send the reason for visit and the department list.' });
  }

  const available = configured();
  if (available.length === 0) {
    return sendJson(res, 503, { error: 'AI department suggestions are not configured.' });
  }
  const chosen = available[0];

  const system =
    'You route hospital appointment requests. Read the patient reason for visit and choose the single best ' +
    `department from this list: ${departments.join(', ')}. ` +
    'Reply with the department name exactly as written in the list, and nothing else. ' +
    'If the reason is unclear, reply with the first department in the list. Do not give medical advice.';

  try {
    const raw = await callProvider(chosen.id, system, [{ role: 'user', content: `Reason for visit: ${reason}` }]);
    const answer = String(raw || '').trim().replace(/[.\s]+$/, '').toLowerCase();
    const match = departments.find((d) => d.toLowerCase() === answer);
    if (!match) throw new Error(`Unrecognised department answer: ${String(raw).slice(0, 80)}`);
    return sendJson(res, 200, { department: match, provider: chosen.label });
  } catch (error) {
    console.error(`[department] ${chosen.label}: ${error.message}`);
    return sendJson(res, 502, { error: 'The department could not be suggested right now.' });
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

async function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const safe = path.normalize(urlPath).replace(/^([/\\])+/, '');
  const filePath = path.join(DIST, safe);
  if (!filePath.startsWith(DIST)) return sendJson(res, 403, { error: 'Forbidden.' });
  try {
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream', ...SECURITY_HEADERS });
    return res.end(data);
  } catch {
    try {
      const html = await readFile(path.join(DIST, 'index.html'));
      res.writeHead(200, { 'Content-Type': MIME['.html'], ...SECURITY_HEADERS });
      return res.end(html);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Run "npm run build" first, or use "npm run dev" during development.');
    }
  }
}

/** Patient record uploads: list, add, and serve the photos. */
async function handleRecords(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/records') {
    const records = await listRecords(url.searchParams.get('patientId') || '');
    return sendJson(res, 200, { records: records.map(withUrls) });
  }
  if (req.method === 'POST' && url.pathname === '/api/records') {
    try {
      const body = JSON.parse(await readBody(req, 25 * 1024 * 1024));
      const record = await addRecord(body);
      return sendJson(res, 201, { record: withUrls(record) });
    } catch (error) {
      return sendJson(res, 400, { error: error.message || 'The record could not be saved.' });
    }
  }
  if (req.method === 'GET' && url.pathname.startsWith('/api/records/file/')) {
    const name = decodeURIComponent(url.pathname.split('/').pop());
    if (!isRecordFileName(name)) return sendJson(res, 404, { error: 'Not found.' });
    try {
      const data = await readRecordFile(name);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-cache', ...SECURITY_HEADERS });
      return res.end(data);
    } catch {
      return sendJson(res, 404, { error: 'Not found.' });
    }
  }
  return sendJson(res, 405, { error: 'Not allowed.' });
}


/** Other /api requests (login, beds, appointments, ...) go to the Laravel backend. */
const LARAVEL = process.env.LARAVEL_URL || 'http://127.0.0.1:8000';
function proxyToLaravel(req, res) {
  const target = new URL(req.url, LARAVEL);
  const upstream = http.request(
    target,
    { method: req.method, headers: { ...req.headers, host: target.host } },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    }
  );
  upstream.on('error', () => {
    if (!res.headersSent) {
      sendJson(res, 502, { message: 'The hospital API is not running. Start it with: php artisan serve' });
    }
  });
  req.pipe(upstream);
}

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/records')) {
    return handleRecords(req, res);
  }
  if (req.url === '/api/department' && req.method === 'POST') {
    return handleDepartment(req, res);
  }
  if (req.url === '/api/assistant/status' && req.method === 'GET') {
    return sendJson(res, 200, { providers: configured() });
  }
  if (req.url === '/api/assistant' && req.method === 'POST') {
    return handleAssistant(req, res);
  }
  if (req.url.startsWith('/api/')) {
    return proxyToLaravel(req, res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  return serveStatic(req, res);
});

server.listen(PORT, '127.0.0.1', () => {
  const names = configured().map((p) => p.label);
  console.log(`BlueChip Healthcare server on http://127.0.0.1:${PORT}`);
  console.log(
    names.length
      ? `AI assistant: ${names.join(', ')} (first one is used by default)`
      : 'AI assistant: not set up. Add GROQ_API_KEY to the .env file and restart.'
  );
});
