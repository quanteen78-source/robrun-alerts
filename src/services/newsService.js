import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import { store } from '../storage/store.js';
import { t } from '../i18n/index.js';
import { fetchLatestNews, cleanSteamMarkup } from './steamService.js';

let timer = null;

export function buildNewsEmbed(newsItem, lang) {
  const summary = cleanSteamMarkup(newsItem.contents, 1200) || newsItem.title;
  const publishedUnix = Number(newsItem.date) || Math.floor(Date.now() / 1000);

  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setAuthor({ name: t(lang, 'news.embedAuthor') })
    .setTitle(newsItem.title?.slice(0, 256) || 'ROB RUN Update')
    .setURL(newsItem.url || `https://store.steampowered.com/app/${config.steamAppId}`)
    .setDescription(`${summary}\n\n🔗 [${t(lang, 'news.readMore')}](${newsItem.url})`)
    .addFields(
      { name: t(lang, 'news.publishedAt'), value: `<t:${publishedUnix}:F> (<t:${publishedUnix}:R>)`, inline: true },
      { name: t(lang, 'news.feedLabel'), value: newsItem.feedlabel || 'Steam', inline: true }
    )
    .setFooter({ text: t(lang, 'common.footer') })
    .setTimestamp(publishedUnix * 1000);
}

export async function pollAndBroadcastNews(client) {
  let newsItems;
  try {
    newsItems = await fetchLatestNews(5);
  } catch (err) {
    console.warn('[News] Failed to fetch Steam news:', err.message);
    return;
  }

  if (!newsItems.length) return;
  const latest = newsItems[0];

  const guilds = store.getAllGuilds().filter((g) => g.news?.enabled && g.news?.channelId);

  for (const guildCfg of guilds) {
    try {
      // First-time baseline without spamming old news
      if (!guildCfg.news.lastNewsGid) {
        await store.updateGuild(guildCfg.guildId, (draft) => {
          draft.news.lastNewsGid = latest.gid;
          return draft;
        });
        continue;
      }

      if (guildCfg.news.lastNewsGid === latest.gid) continue;

      // Collect unseen items in chronological order (max 3 per cycle)
      const unseen = [];
      for (const item of newsItems) {
        if (item.gid === guildCfg.news.lastNewsGid) break;
        unseen.push(item);
      }
      const toSend = unseen.slice(0, 3).reverse();
      if (!toSend.length) continue;

      const channel = await client.channels.fetch(guildCfg.news.channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) continue;

      for (const item of toSend) {
        const embed = buildNewsEmbed(item, guildCfg.language);
        const content = guildCfg.news.roleId ? `<@&${guildCfg.news.roleId}>` : undefined;
        await channel.send({ content, embeds: [embed] });
      }

      await store.updateGuild(guildCfg.guildId, (draft) => {
        draft.news.lastNewsGid = latest.gid;
        return draft;
      });
    } catch (err) {
      console.warn(`[News] Failed sending update to guild ${guildCfg.guildId}:`, err.message);
    }
  }
}

export function startNewsLoop(client) {
  // Run shortly after startup, then on schedule
  setTimeout(() => pollAndBroadcastNews(client), 15000);
  if (timer) clearInterval(timer);
  timer = setInterval(() => pollAndBroadcastNews(client), config.newsPollMs);
}

export function stopNewsLoop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
