import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { SUPPORTED_LANGUAGES, getLanguageMeta, t } from '../i18n/index.js';
import { store } from '../storage/store.js';

export function buildSetupHubPayload(guildCfg, channel) {
  const lang = guildCfg.language;
  const langMeta = getLanguageMeta(lang);

  const newsText = guildCfg.news.enabled
    ? `✅ ${t(lang, 'common.enabled')} (<#${guildCfg.news.channelId}>)`
    : `❌ ${t(lang, 'common.disabled')}`;

  const wipeText =
    guildCfg.wipe.enabled && guildCfg.wipe.wipeAt
      ? `✅ ${guildCfg.wipe.stateName} (<#${guildCfg.wipe.channelId}> • <t:${Math.floor(guildCfg.wipe.wipeAt / 1000)}:R>)`
      : `❌ ${t(lang, 'common.disabled')}`;

  const guideText = guildCfg.guide.channelId
    ? `✅ <#${guildCfg.guide.channelId}>`
    : `❌ ${t(lang, 'common.notSet')}`;

  const embed = new EmbedBuilder()
    .setColor(0x6366f1)
    .setTitle(`⚙️ ${t(lang, 'setup.title')}`)
    .setDescription(t(lang, 'setup.desc', { channel: channel?.name || 'channel' }))
    .addFields(
      { name: `🌐 ${t(lang, 'setup.currentLang')}`, value: `${langMeta.emoji} **${langMeta.nativeName}**`, inline: true },
      { name: `📰 ${t(lang, 'setup.newsStatus')}`, value: newsText, inline: false },
      { name: `🚨 ${t(lang, 'setup.wipeStatus')}`, value: wipeText, inline: false },
      { name: `📘 ${t(lang, 'setup.guideStatus')}`, value: guideText, inline: false }
    )
    .setFooter({ text: t(lang, 'common.footer') })
    .setTimestamp();

  const langSelect = new StringSelectMenuBuilder()
    .setCustomId('setup_select_lang')
    .setPlaceholder(t(lang, 'setup.selectLangPlaceholder'))
    .addOptions(
      SUPPORTED_LANGUAGES.map((l) => ({
        label: `${l.nativeName} (${l.name})`,
        value: l.code,
        emoji: l.emoji,
        default: l.code === lang,
      }))
    );

  const rowLang = new ActionRowBuilder().addComponents(langSelect);

  const rowPrimary = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('setup_btn_news_here')
      .setLabel(t(lang, 'setup.btnNewsHere'))
      .setEmoji('📰')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('setup_btn_wipe_modal')
      .setLabel(t(lang, 'setup.btnWipeModal'))
      .setEmoji('🚨')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('setup_btn_guide_here')
      .setLabel(t(lang, 'setup.btnGuideHere'))
      .setEmoji('📘')
      .setStyle(ButtonStyle.Success)
  );

  const rowSecondary = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('setup_btn_disable_news')
      .setLabel(t(lang, 'setup.btnDisableNews'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!guildCfg.news.enabled),
    new ButtonBuilder()
      .setCustomId('setup_btn_disable_wipe')
      .setLabel(t(lang, 'setup.btnDisableWipe'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!guildCfg.wipe.enabled)
  );

  return { embeds: [embed], components: [rowLang, rowPrimary, rowSecondary] };
}

export function buildWipeSetupModal(lang) {
  const modal = new ModalBuilder()
    .setCustomId('setup_modal_wipe')
    .setTitle(t(lang, 'setup.wipeModalTitle').slice(0, 45));

  const stateInput = new TextInputBuilder()
    .setCustomId('wipe_state')
    .setLabel(t(lang, 'setup.wipeModalState').slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('EU-14')
    .setValue('EU-01')
    .setRequired(true);

  const daysInput = new TextInputBuilder()
    .setCustomId('wipe_days')
    .setLabel(t(lang, 'setup.wipeModalDays').slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('7')
    .setValue('7')
    .setRequired(true);

  const hoursInput = new TextInputBuilder()
    .setCustomId('wipe_hours')
    .setLabel(t(lang, 'setup.wipeModalHours').slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('0')
    .setValue('0')
    .setRequired(true);

  const minutesInput = new TextInputBuilder()
    .setCustomId('wipe_minutes')
    .setLabel(t(lang, 'setup.wipeModalMinutes').slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('0')
    .setValue('0')
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(stateInput),
    new ActionRowBuilder().addComponents(daysInput),
    new ActionRowBuilder().addComponents(hoursInput),
    new ActionRowBuilder().addComponents(minutesInput)
  );

  return modal;
}

export const setupCommand = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Interactive setup hub: choose language and configure News, Wipe & Guide in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const payload = buildSetupHubPayload(guildCfg, interaction.channel);
    await interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
  },
};
