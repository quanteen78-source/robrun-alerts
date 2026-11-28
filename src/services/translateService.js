import { config } from '../config.js';

// Multi-provider translation service designed for cloud hosts (like Render.com).
// Priority:
// 1. DeepL Official API (if DEEPL_API_KEY is set — 500k chars/mo free, never IP rate-limited)
// 2. Gemini Official API (if GEMINI_API_KEY is set — free tier, ideal for gaming patch notes)
// 3. Keyless public fallbacks: Lingva instances -> MyMemory -> Google Translate

const translationCache = new Map();
const MAX_CACHE_ENTRIES = 200;

const LANG_NAMES = {
  tr: 'Turkish',
  en: 'English',
  ar: 'Arabic',
  fr: 'French',
  ru: 'Russian',
  de: 'German',
  es: 'Spanish',
  pt: 'Portuguese',
};

const DEEPL_LANG_MAP = {
  tr: 'TR',
  en: 'EN',
  ar: 'AR',
  fr: 'FR',
  ru: 'RU',
  de: 'DE',
  es: 'ES',
  pt: 'PT-BR',
};

const LINGVA_HOSTS = [
  'https://lingva.ml',
  'https://lingva.lunar.icu',
  'https://lingva.thedaviddelta.com',
];

function setCache(key, value) {
  if (translationCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = translationCache.keys().next().value;
    translationCache.delete(oldestKey);
  }
  translationCache.set(key, value);
}

async function translateWithDeepL(text, targetLang) {
  const key = config.deeplApiKey;
  if (!key) throw new Error('DEEPL_API_KEY not set');

  const baseUrl = key.endsWith(':fx')
    ? 'https://api-free.deepl.com/v2/translate'
    : 'https://api.deepl.com/v2/translate';

  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      Authorization: `DeepL-Auth-Key ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: [text],
      target_lang: DEEPL_LANG_MAP[targetLang] || targetLang.toUpperCase(),
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`DeepL HTTP ${res.status}`);
  const data = await res.json();
  const out = data?.translations?.[0]?.text;
  if (!out) throw new Error('Empty DeepL translation');
  return out;
}

let cachedGeminiModels = null;

async function discoverGeminiModels(key) {
  if (Array.isArray(cachedGeminiModels) && cachedGeminiModels.length > 0) {
    return cachedGeminiModels;
  }

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`Gemini models.list HTTP ${res.status}`);
  }

  const data = await res.json();
  const list = Array.isArray(data?.models) ? data.models : [];

  const badPatterns = /embed|aqa|imagen|veo|tts|audio|live|image|vision|robotics|computer|learnlm|gemma|bisect|001$/i;
  const usable = list
    .filter(
      (m) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        typeof m.name === 'string' &&
        m.name.includes('gemini') &&
        !badPatterns.test(m.name)
    )
    .map((m) => m.name.replace(/^models\//, ''));

  // Prefer Flash models (fast & free-tier friendly), newest first
  const flashModels = usable.filter((name) => name.includes('flash')).sort().reverse();
  const otherModels = usable.filter((name) => !name.includes('flash')).sort().reverse();

  cachedGeminiModels = [...flashModels, ...otherModels].slice(0, 6);
  console.log(`[Translate] Discovered Gemini models: ${cachedGeminiModels.join(', ') || 'none'}`);
  return cachedGeminiModels;
}

async function translateWithGemini(text, targetLang) {
  const key = config.geminiApiKey;
  if (!key) throw new Error('GEMINI_API_KEY not set');

  const langName = LANG_NAMES[targetLang] || targetLang;
  const models = await discoverGeminiModels(key);
  if (!models.length) throw new Error('No usable Gemini generateContent models found');

  const modelErrors = [];

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Translate the following ROB RUN game Steam announcement into natural ${langName}. Preserve line breaks, bullet points, and game/brand names like ROB RUN and Steam. Output ONLY the translated text with no extra commentary:\n\n${text}`,
                },
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Gemini(${model}) HTTP ${res.status}${errText ? ` ${errText.slice(0, 80)}` : ''}`);
      }
      const data = await res.json();
      const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!out) throw new Error(`Empty Gemini(${model}) translation`);

      // Pin winning model first for future calls
      cachedGeminiModels = [model, ...models.filter((m) => m !== model)];
      return out;
    } catch (err) {
      modelErrors.push(err.message);
    }
  }

  throw new Error(modelErrors.join(' ; '));
}

async function translateWithLingva(text, targetLang) {
  let lastErr = new Error('No Lingva host succeeded');
  for (const host of LINGVA_HOSTS) {
    try {
      const url = `${host}/api/v1/en/${encodeURIComponent(targetLang)}/${encodeURIComponent(text)}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'RobRunAlertsBot/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`${host} HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.translation) throw new Error(`${host} empty translation`);
      return data.translation;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function translateWithMyMemory(text, targetLang) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 480))}&langpair=en|${encodeURIComponent(targetLang)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'RobRunAlertsBot/1.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  if (data?.responseStatus && Number(data.responseStatus) !== 200) {
    throw new Error(`MyMemory status ${data.responseStatus}`);
  }
  const translated = data?.responseData?.translatedText;
  if (!translated || typeof translated !== 'string') throw new Error('Empty MyMemory response');
  return translated;
}

async function translateWithGoogle(text, targetLang) {
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=` +
    encodeURIComponent(text);

  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Google HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.[0])) throw new Error('Unexpected Google response');
  return data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('');
}

function splitChunks(text, maxLen = 450) {
  if (text.length <= maxLen) return [text];
  const paragraphs = text.split('\n');
  const chunks = [];
  let current = '';

  for (const para of paragraphs) {
    if ((current ? `${current}\n${para}` : para).length <= maxLen) {
      current = current ? `${current}\n${para}` : para;
    } else {
      if (current) chunks.push(current);
      if (para.length <= maxLen) {
        current = para;
      } else {
        // Split very long single paragraph by sentence/space
        let rem = para;
        while (rem.length > maxLen) {
          let cut = rem.lastIndexOf('. ', maxLen);
          if (cut < maxLen * 0.4) cut = rem.lastIndexOf(' ', maxLen);
          if (cut <= 0) cut = maxLen;
          else cut += 1;
          chunks.push(rem.slice(0, cut).trim());
          rem = rem.slice(cut).trim();
        }
        current = rem;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function runFallbackChain(text, targetLang) {
  const errors = [];

  if (config.deeplApiKey) {
    try {
      return await translateWithDeepL(text, targetLang);
    } catch (err) {
      errors.push(err.message);
    }
  }

  if (config.geminiApiKey) {
    try {
      return await translateWithGemini(text, targetLang);
    } catch (err) {
      errors.push(err.message);
    }
  }

  const keylessProviders = [translateWithLingva, translateWithMyMemory, translateWithGoogle];
  for (const provider of keylessProviders) {
    try {
      const chunks = splitChunks(text, 450);
      const translatedChunks = [];
      for (const chunk of chunks) {
        translatedChunks.push(await provider(chunk, targetLang));
      }
      return translatedChunks.join('\n');
    } catch (err) {
      errors.push(err.message);
    }
  }

  console.warn(`[Translate] All providers failed for "${targetLang}": ${errors.join(' | ')}`);
  return text;
}

export async function translateText(text, targetLang, cacheKey = null) {
  const lang = String(targetLang || 'en').toLowerCase();
  if (!text || lang === 'en') return text;

  const key = cacheKey ? `${cacheKey}:${lang}` : null;
  if (key && translationCache.has(key)) {
    return translationCache.get(key);
  }

  const result = await runFallbackChain(String(text).trim(), lang);
  if (key && result !== text) {
    setCache(key, result);
  }
  return result;
}
