import { ChannelType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { config } from '../config.js';
import { t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { fetchLatestNews } from '../services/steamService.js';
import { buildNewsEmbed } from '../services/newsService.js';

export const setupNewsCommand = {
  data: new SlashCommandBuilder()
    .setName('setup-news')
    .setDescription('Configure automatic ROB RUN Steam news, server outage alerts & announcement relay')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('enable')
        .setDescription('Enable automatic Steam patch notes & outage alerts in this channel')
        .addRoleOption((opt) =>
          opt.setName('role').setDescription('Optional role to ping on new announcements').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('alerts')
        .setDescription('Toggle automatic ROB RUN outage / maintenance & EOS alerts in your news channel')
        .addBooleanOption((opt) =>
          opt.setName('enabled').setDescription('Enable or disable automatic status alerts').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('relay')
        .setDescription('Auto-translate official ROB RUN Discord announcements from a Followed channel into news')
        .addChannelOption((opt) =>
          opt
            .setName('source')
            .setDescription('Source channel following official ROB RUN Discord (leave empty to disable)')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('test').setDescription('Post the latest official ROB RUN Steam announcement here now')
    )
    .addSubcommand((sub) => sub.setName('disable').setDescription('Disable automatic Steam news & outage tracking')),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;
    const sub = interaction.options.getSubcommand();

    if (sub === 'disable') {
      await store.updateGuild(interaction.guildId, (draft) => {
        draft.news.enabled = false;
        draft.news.channelId = null;
        draft.news.roleId = null;
        draft.news.relayChannelId = null;
        return draft;
      });
      await interaction.reply({ content: t(lang, 'news.disabled'), flags: MessageFlags.Ephemeral });
      return;
    }

    if (sub === 'alerts') {
      const enabled = interaction.options.getBoolean('enabled', true);
      await store.updateGuild(interaction.guildId, (draft) => {
        draft.news.statusAlerts = enabled;
        return draft;
      });
      await interaction.reply({
        content: t(lang, enabled ? 'news.alertsEnabled' : 'news.alertsDisabled'),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'relay') {
      const sourceChannel = interaction.options.getChannel('source');
      if (!sourceChannel) {
        await store.updateGuild(interaction.guildId, (draft) => {
          draft.news.relayChannelId = null;
          return draft;
        });
        await interaction.reply({ content: t(lang, 'news.relayDisabled'), flags: MessageFlags.Ephemeral });
        return;
      }

      if (!guildCfg.news.enabled || !guildCfg.news.channelId) {
        await interaction.reply({ content: t(lang, 'news.relayNeedsNews'), flags: MessageFlags.Ephemeral });
        return;
      }

      if (sourceChannel.id === guildCfg.news.channelId) {
        await interaction.reply({ content: t(lang, 'news.relaySameChannel'), flags: MessageFlags.Ephemeral });
        return;
      }

      await store.updateGuild(interaction.guildId, (draft) => {
        draft.news.relayChannelId = sourceChannel.id;
        return draft;
      });

      const extraNote = config.enableMessageRelay ? '' : `\n⚠️ ${t(lang, 'news.relayIntentNote')}`;
      await interaction.reply({
        content: `${t(lang, 'news.relayEnabled', {
          sourceId: sourceChannel.id,
          targetId: guildCfg.news.channelId,
        })}${extraNote}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (sub === 'test') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const items = await fetchLatestNews(3).catch(() => []);
      if (!items.length) {
        await interaction.editReply({ content: t(lang, 'news.noNewsFound') });
        return;
      }
      const embed = await buildNewsEmbed(items[0], lang);
      await interaction.channel.send({ embeds: [embed] });
      await interaction.editReply({ content: t(lang, 'news.testSent') });
      return;
    }

    // enable
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const role = interaction.options.getRole('role');
    const latestItems = await fetchLatestNews(1).catch(() => []);
    const latestGid = latestItems[0]?.gid || guildCfg.news.lastNewsGid || null;

    await store.updateGuild(interaction.guildId, (draft) => {
      draft.news = {
        ...draft.news,
        enabled: true,
        channelId: interaction.channelId,
        roleId: role?.id || null,
        lastNewsGid: latestGid,
        statusAlerts: draft.news?.statusAlerts !== false,
      };
      return draft;
    });

    await interaction.editReply({
      content: t(lang, 'news.setupSuccess', {
        channelId: interaction.channelId,
        role: role ? `<@&${role.id}>` : t(lang, 'common.none'),
      }),
    });
  },
};
