import 'dotenv/config';

export const config = {
  discordToken: process.env.DISCORD_TOKEN?.trim() || '',
  discordClientId: process.env.DISCORD_CLIENT_ID?.trim() || '',
  discordGuildId: process.env.DISCORD_GUILD_ID?.trim() || '',
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  deeplApiKey: process.env.DEEPL_API_KEY?.trim() || '',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  steamAppId: process.env.STEAM_APP_ID?.trim() || '4262460',
  defaultLang: (process.env.DEFAULT_LANG?.trim() || 'tr').toLowerCase(),
  statusTemplate: process.env.STATUS_TEMPLATE?.trim() || 'ROB RUN | {count} online',
  enableMessageRelay: process.env.ENABLE_MESSAGE_RELAY === 'true',
  playerPollMs: Math.max(60, Number(process.env.PLAYER_POLL_SECONDS) || 180) * 1000,
  newsPollMs: Math.max(120, Number(process.env.NEWS_POLL_SECONDS) || 300) * 1000,
  statusPollMs: Math.max(120, Number(process.env.STATUS_POLL_SECONDS) || 180) * 1000,
  wipeTickMs: Math.max(30, Number(process.env.WIPE_TICK_SECONDS) || 60) * 1000,
  port: Number(process.env.PORT) || 3000,
  websiteUrl: process.env.WEBSITE_URL?.trim() || 'https://robrun-alerts.onrender.com',
  githubUrl: process.env.GITHUB_URL?.trim() || 'https://github.com/quanteen78-source/robrun-alerts',
};

export function validateConfig() {
  const missing = [];
  if (!config.discordToken) missing.push('DISCORD_TOKEN');
  if (!config.discordClientId) missing.push('DISCORD_CLIENT_ID');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
