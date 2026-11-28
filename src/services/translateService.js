// Lightweight free translation service with in-memory cache + fallback.
// Supports all bot languages (tr, en, ar, fr, ru, de, es, pt, etc.) without needing an API key.

const translationCache = new Map();
const MAX_CACHE_ENTRIES = 200;

function setCache(key, value) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    translationCache.delete(oldestKey);
  }
  translationCache.set(key, value);
}

async function translateChunkGoogle(text, targetLang) {
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=` +
    encodeURIComponent(text);

  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Google Translate HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!Array.isArray(data?.[0])) {
    throw new Error('Unexpected Google Translate response');
  }

  return data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('');
}

async function translateChunkMyMemory(text, targetLang) {
  const url =
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=en|${encodeURIComponent(targetLang)}`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'RobRunAlertsBot/1.0' },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`MyMemory HTTP ${res.status}`);
  }

  const data = await res.json();
  const translated = data?.responseData?.translatedText;
  if (!translated || typeof translated !== 'string') {
    throw new Error('Unexpected MyMemory response');
  }
  return translated;
}

async function translateLine(line, targetLang) {
  const trimmed = line.trim();
  if (!trimmed) return '';

  // Keep bullet prefix intact
  const bulletMatch = trimmed.match(/^([•\-*]\s+)(.*)$/);
  const prefix = bulletMatch ? bulletMatch[1] : '';
  const body = bulletMatch ? bulletMatch[2] : trimmed;

  try {
    const translated = await translateChunkGoogle(body, targetLang);
    return `${prefix}${translated}`;
  } catch (googleErr) {
    try {
      const fallback = await translateChunkMyMemory(body, targetLang);
      return `${prefix}${fallback}`;
    } catch {
      console.warn('[Translate] Failed translating chunk:', googleErr.message);
      return line;
    }
  }
}

export async function translateText(text, targetLang, cacheKey = null) {
  const lang = String(targetLang || 'en').toLowerCase();
  if (!text || lang === 'en') return text;

  const key = cacheKey ? `${cacheKey}:${lang}` : null;
  if (key && translationCache.has(key)) {
    return translationCache.get(key);
  }

  // Translate paragraph by paragraph to preserve Discord line breaks & bullet lists
  const lines = String(text).split('\n');
  const out = [];

  for (const line of lines) {
    if (!line.trim()) {
      out.push('');
      continue;
    }
    const translated = await translateLine(line, lang);
    out.push(translated);
  }

  const result = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (key) setCache(key, result);
  return result;
}
