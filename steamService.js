import { config } from '../config.js';

const STEAM_PLAYERS_URL = `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${config.steamAppId}`;
// maxlength=0 returns full BBCode with intact line breaks (positive maxlength makes Steam strip newlines!)
const STEAM_NEWS_URL = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${config.steamAppId}&count=5&maxlength=0&format=json`;

let lastKnownPlayerCount = null;

export function getLastKnownPlayerCount() {
  return lastKnownPlayerCount;
}

export async function fetchPlayerCount() {
  const res = await fetch(STEAM_PLAYERS_URL, {
    headers: { 'User-Agent': 'RobRunDiscordBot/1.0' },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Steam player count API returned HTTP ${res.status}`);
  }

  const json = await res.json();
  const count = json?.response?.player_count;
  if (typeof count !== 'number') {
    throw new Error('Unexpected Steam player count response payload');
  }

  lastKnownPlayerCount = count;
  return count;
}

export async function fetchLatestNews(count = 5) {
  const url = `${STEAM_NEWS_URL.replace('count=5', `count=${count}`)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'RobRunDiscordBot/1.0' },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`Steam news API returned HTTP ${res.status}`);
  }

  const json = await res.json();
  const items = json?.appnews?.newsitems;
  if (!Array.isArray(items)) return [];

  // Prefer official Steam Community Announcements first, fallback to all items
  const official = items.filter(
    (item) => item.feedname === 'steam_community_announcements' || item.feed_type === 1
  );
  return official.length > 0 ? official : items;
}

export function cleanSteamMarkup(rawText = '', maxLen = 1200) {
  let text = String(rawText);

  // Convert Steam BBCode & HTML into clean, readable Discord Markdown with proper line breaks
  text = text
    .replace(/\r\n/g, '\n')
    .replace(/\[h1\](.*?)\[\/h1\]/gis, '\n**$1**\n')
    .replace(/\[h2\](.*?)\[\/h2\]/gis, '\n**$1**\n')
    .replace(/\[h3\](.*?)\[\/h3\]/gis, '\n**$1**\n')
    .replace(/\[b\](.*?)\[\/b\]/gis, '**$1**')
    .replace(/\[i\](.*?)\[\/i\]/gis, '*$1*')
    .replace(/\[u\](.*?)\[\/u\]/gis, '__$1__')
    .replace(/\[strike\](.*?)\[\/strike\]/gis, '~~$1~~')
    .replace(/\[url=(.*?)\](.*?)\[\/url\]/gis, '[$2]($1)')
    .replace(/\[img\].*?\[\/img\]/gis, '')
    .replace(/\{STEAM_CLAN_IMAGE\}\S+/g, '')
    .replace(/\[\/p\]/gi, '\n\n')
    .replace(/\[p\]/gi, '')
    .replace(/\[list\]|\[olist\]/gi, '\n')
    .replace(/\[\/list\]|\[\/olist\]/gi, '\n')
    .replace(/\[\*\]/g, '\n• ')
    .replace(/\[\/\*\]/g, '')
    .replace(/\[\/quote\]/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/li>/gi, '')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\[\/?[a-z0-9=*_-]+\]/gi, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (text.length > maxLen) {
    text = `${text.slice(0, maxLen - 3).trimEnd()}...`;
  }

  return text;
}
