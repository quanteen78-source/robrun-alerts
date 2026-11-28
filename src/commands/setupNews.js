import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { fetchLatestNews } from '../services/steamService.js';
import { buildNewsEmbed } from '../services/newsService.js';

export const setupNewsCommand = {
  data: new SlashCommandBuilder()
    .setName('setup-news')
    .setDescription('Configure automatic ROB RUN Steam patch notes & announcements in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('enable')
        .setDescription('Enable automatic Steam patch notes in this channel')
        .addRoleOption((opt) =>
          opt.setName('role').setDescription('Optional role to ping on new announcements').setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub.setName('test').setDescription('Post the latest official ROB RUN Steam announcement here now')
    )
    .addSubcommand((sub) => sub.setName('disable').setDescription('Disable automatic Steam news tracking')),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;
    const sub = interaction.options.getSubcommand();

    if (sub === 'disable') {
      await store.updateGuild(interaction.guildId, (draft) => {
        draft.news.enabled = false;
        draft.news.channelId = null;
        draft.news.roleId = null;
        return draft;
      });
      await interaction.reply({ content: t(lang, 'news.disabled'), flags: MessageFlags.Ephemeral });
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
        enabled: true,
        channelId: interaction.channelId,
        roleId: role?.id || null,
        lastNewsGid: latestGid,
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
