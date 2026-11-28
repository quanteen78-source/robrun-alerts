import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCALES_DIR = path.join(__dirname, 'locales');

const locales = new Map();

for (const file of fs.readdirSync(LOCALES_DIR)) {
  if (!file.endsWith('.json')) continue;
  const code = file.replace('.json', '').toLowerCase();
  const raw = fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8');
  locales.set(code, JSON.parse(raw));
}

export const SUPPORTED_LANGUAGES = Array.from(locales.entries()).map(([code, data]) => ({
  code,
  name: data._meta?.name || code.toUpperCase(),
  nativeName: data._meta?.nativeName || code.toUpperCase(),
  emoji: data._meta?.emoji || '🌐',
}));

export function isSupportedLanguage(code) {
  return locales.has(String(code || '').toLowerCase());
}

export function getLanguageMeta(code) {
  const normalized = isSupportedLanguage(code) ? code.toLowerCase() : 'en';
  return SUPPORTED_LANGUAGES.find((l) => l.code === normalized) || SUPPORTED_LANGUAGES[0];
}

function resolveKey(obj, keyPath) {
  return keyPath.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function t(lang, key, vars = {}) {
  const normalized = isSupportedLanguage(lang) ? lang.toLowerCase() : config.defaultLang;
  const primary = locales.get(normalized) || locales.get('en');
  const fallback = locales.get('en');

  let value = resolveKey(primary, key);
  if (value === undefined) {
    value = resolveKey(fallback, key);
  }
  if (typeof value !== 'string') {
    return key;
  }

  return value.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`));
}

export function pickLocalized(field, lang) {
  if (typeof field === 'string') return field;
  if (!field || typeof field !== 'object') return '';
  const code = isSupportedLanguage(lang) ? lang.toLowerCase() : 'en';
  return field[code] || field.en || field.tr || Object.values(field)[0] || '';
}
