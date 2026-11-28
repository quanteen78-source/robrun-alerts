import { EmbedBuilder } from 'discord.js';
import { store } from '../storage/store.js';
import { t } from '../i18n/index.js';
import { translateText } from './translateService.js';

const MAINTENANCE_REGEX =
  /mainten|restart|shutdown|shut down|downtime|outage|server(s)?\s+(down|offline|closing|reboot)|hotfix|bakım|patch|update/i;

export async function handleRelayMessage(message) {
  if (!message.guildId) return;
  // Never react to our own messages (prevents infinite loops)
  if (message.author?.id === message.client.user?.id) return;

  const guildCfg = store.getGuild(message.guildId);
  if (!guildCfg.news?.enabled || !guildCfg.news?.channelId || !guildCfg.news?.relayChannelId) {
    return;
  }

  if (message.channelId !== guildCfg.news.relayChannelId) return;
  if (guildCfg.news.relayChannelId === guildCfg.news.channelId) return;

  // Gather text from message content and/or forwarded embeds
  const parts = [];
  if (message.content?.trim()) {
    parts.push(message.content.trim());
  }
  for (const emb of message.embeds || []) {
    if (emb.title) parts.push(`**${emb.title}**`);
    if (emb.description) parts.push(emb.description);
  }

  const rawText = parts.join('\n\n').trim();
  if (!rawText) return;

  const lang = guildCfg.language;
  const isMaintenance = MAINTENANCE_REGEX.test(rawText);

  try {
    const targetChannel = await message.client.channels.fetch(guildCfg.news.channelId).catch(() => null);
    if (!targetChannel || !targetChannel.isTextBased()) return;

    const translated = await translateText(rawText.slice(0, 2000), lang, `relay_${message.id}`);

    const embed = new EmbedBuilder()
      .setColor(isMaintenance ? 0xef4444 : 0x3b82f6)
      .setAuthor({
        name: isMaintenance ? t(lang, 'news.relayMaintenanceAuthor') : t(lang, 'news.relayAnnouncementAuthor'),
      })
      .setDescription((translated || rawText).slice(0, 4000))
      .setFooter({ text: t(lang, 'common.footer') })
      .setTimestamp(message.createdTimestamp);

    const content = guildCfg.news.roleId ? `<@&${guildCfg.news.roleId}>` : undefined;
    await targetChannel.send({ content, embeds: [embed] });
  } catch (err) {
    console.warn(`[Relay] Failed forwarding announcement for guild ${message.guildId}:`, err.message);
  }
}
