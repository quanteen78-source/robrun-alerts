import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} from 'discord.js';
import { t, pickLocalized } from '../i18n/index.js';
import { store } from '../storage/store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const GUIDE_PATH = path.join(__dirname, '..', 'data', 'guide.json');

export const guideData = JSON.parse(fs.readFileSync(GUIDE_PATH, 'utf8'));

export function buildGuidePanelPayload(lang) {
  const embed = new EmbedBuilder()
    .setColor(0x3b82f6)
    .setTitle(t(lang, 'guide.panelTitle'))
    .setDescription(t(lang, 'guide.panelDesc'))
    .setFooter({ text: t(lang, 'common.footer') })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('guide_open_items')
      .setLabel(t(lang, 'guide.btnItems'))
      .setEmoji('🔫')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('guide_open_maps')
      .setLabel(t(lang, 'guide.btnMaps'))
      .setEmoji('🗺️')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('guide_open_heists')
      .setLabel(t(lang, 'guide.btnHeists'))
      .setEmoji('💰')
      .setStyle(ButtonStyle.Danger)
  );

  return { embeds: [embed], components: [row] };
}

export async function deployGuidePanel(guildId, channel, lang) {
  const payload = buildGuidePanelPayload(lang);
  const posted = await channel.send(payload);

  await store.updateGuild(guildId, (draft) => {
    draft.guide = {
      channelId: channel.id,
      messageId: posted.id,
    };
    return draft;
  });

  return posted;
}

export async function refreshGuidePanelMessage(client, guildCfg) {
  if (!guildCfg.guide?.channelId || !guildCfg.guide?.messageId) return;
  try {
    const channel = await client.channels.fetch(guildCfg.guide.channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    const message = await channel.messages.fetch(guildCfg.guide.messageId).catch(() => null);
    if (!message) return;

    await message.edit(buildGuidePanelPayload(guildCfg.language));
  } catch (err) {
    console.warn(`[Guide] Could not refresh panel for guild ${guildCfg.guildId}:`, err.message);
  }
}

export function buildCategorySelectMenu(type, lang) {
  if (type === 'items') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('guide_select_item')
      .setPlaceholder(t(lang, 'guide.selectItemPlaceholder'))
      .addOptions(
        guideData.items.slice(0, 25).map((item) => ({
          label: item.name,
          value: item.id,
          description: `${t(lang, `guide.categories.${item.category}`)} • ${t(lang, `guide.rarities.${item.rarity}`)}`.slice(
            0,
            100
          ),
        }))
      );
    return new ActionRowBuilder().addComponents(select);
  }

  if (type === 'maps') {
    const select = new StringSelectMenuBuilder()
      .setCustomId('guide_select_map')
      .setPlaceholder(t(lang, 'guide.selectMapPlaceholder'))
      .addOptions(
        guideData.maps.slice(0, 25).map((m) => ({
          label: m.name,
          value: m.id,
          description: t(lang, `guide.risks.${m.risk}`).slice(0, 100),
        }))
      );
    return new ActionRowBuilder().addComponents(select);
  }

  const select = new StringSelectMenuBuilder()
    .setCustomId('guide_select_heist')
    .setPlaceholder(t(lang, 'guide.selectHeistPlaceholder'))
    .addOptions(
      guideData.heists.slice(0, 25).map((h) => ({
        label: h.name,
        value: h.id,
        description: `${t(lang, `guide.risks.${h.risk}`)} • ${pickLocalized(h.location, lang)}`.slice(0, 100),
      }))
    );
  return new ActionRowBuilder().addComponents(select);
}

export function buildItemEmbed(item, lang) {
  const rarityColors = {
    common: 0x94a3b8,
    uncommon: 0x22c55e,
    rare: 0x3b82f6,
    epic: 0xa855f7,
    legendary: 0xf59e0b,
    exotic: 0xef4444,
  };

  return new EmbedBuilder()
    .setColor(rarityColors[item.rarity] || 0x3b82f6)
    .setTitle(`🔫 ${item.name}`)
    .setDescription(pickLocalized(item.description, lang))
    .addFields(
      { name: t(lang, 'guide.categoryLabel'), value: t(lang, `guide.categories.${item.category}`), inline: true },
      { name: t(lang, 'guide.tierLabel'), value: item.tier || '-', inline: true },
      { name: t(lang, 'guide.rarityLabel'), value: t(lang, `guide.rarities.${item.rarity}`), inline: true },
      { name: t(lang, 'guide.locationLabel'), value: pickLocalized(item.location, lang) },
      { name: `💡 ${t(lang, 'guide.tipLabel')}`, value: pickLocalized(item.tip, lang) }
    )
    .setFooter({ text: t(lang, 'common.footer') });
}

export function buildMapEmbed(mapEntry, lang) {
  return new EmbedBuilder()
    .setColor(0x10b981)
    .setTitle(`🗺️ ${mapEntry.name}`)
    .setDescription(pickLocalized(mapEntry.description, lang))
    .addFields(
      { name: t(lang, 'guide.riskLabel'), value: t(lang, `guide.risks.${mapEntry.risk}`), inline: true },
      { name: t(lang, 'guide.districtsLabel'), value: pickLocalized(mapEntry.districts, lang) },
      { name: `📌 ${t(lang, 'guide.highlightsLabel')}`, value: pickLocalized(mapEntry.highlights, lang) }
    )
    .setFooter({ text: t(lang, 'common.footer') });
}

export function buildHeistEmbed(heist, lang) {
  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`💰 ${heist.name}`)
    .addFields(
      { name: t(lang, 'guide.locationLabel'), value: pickLocalized(heist.location, lang), inline: true },
      { name: t(lang, 'guide.riskLabel'), value: t(lang, `guide.risks.${heist.risk}`), inline: true },
      { name: t(lang, 'guide.drillTimeLabel'), value: pickLocalized(heist.drillTime, lang), inline: true },
      { name: t(lang, 'guide.requiredGearLabel'), value: pickLocalized(heist.requiredGear, lang) },
      { name: t(lang, 'guide.rewardLabel'), value: pickLocalized(heist.reward, lang) },
      { name: `💡 ${t(lang, 'guide.tipLabel')}`, value: pickLocalized(heist.tip, lang) }
    )
    .setFooter({ text: t(lang, 'common.footer') });
}
