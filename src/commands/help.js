import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import { config } from '../config.js';
import { getLanguageMeta, t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { getLastKnownPlayerCount } from '../services/steamService.js';

export const helpCommand = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all ROB RUN bot commands, links, and current server setup')
    .setDMPermission(false),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;
    const langMeta = getLanguageMeta(lang);
    const livePlayers = getLastKnownPlayerCount();
    const playersText =
      typeof livePlayers === 'number' ? new Intl.NumberFormat('en-US').format(livePlayers) : '...';

    const clientId = config.discordClientId || interaction.client.user?.id || '1576222345520091377';
    const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=216064&integration_type=0&scope=bot+applications.commands`;
    const topggUrl = `https://top.gg/bot/${clientId}`;

    const embed = new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle(`📘 ${t(lang, 'help.title')}`)
      .setDescription(t(lang, 'help.desc'))
      .addFields(
        {
          name: `👥 ${t(lang, 'help.generalTitle')}`,
          value: [
            `• \`/help\` — ${t(lang, 'help.cmdHelp')}`,
            `• \`/status\` — ${t(lang, 'help.cmdStatus')}`,
            `• \`/guide item\` — ${t(lang, 'help.cmdGuideItem')}`,
            `• \`/guide map\` — ${t(lang, 'help.cmdGuideMap')}`,
            `• \`/guide heist\` — ${t(lang, 'help.cmdGuideHeist')}`,
          ].join('\n'),
        },
        {
          name: `🛠️ ${t(lang, 'help.adminTitle')}`,
          value: [
            `• \`/setup\` — ${t(lang, 'help.cmdSetup')}`,
            `• \`/language\` — ${t(lang, 'help.cmdLanguage')}`,
            `• \`/setup-news\` — ${t(lang, 'help.cmdSetupNews')}`,
            `• \`/setup-wipe\` — ${t(lang, 'help.cmdSetupWipe')}`,
            `• \`/setup-guide\` — ${t(lang, 'help.cmdSetupGuide')}`,
          ].join('\n'),
        },
        {
          name: `🌐 ${t(lang, 'setup.currentLang')}`,
          value: `${langMeta.emoji} ${langMeta.nativeName}`,
          inline: true,
        },
        {
          name: `🎮 ${t(lang, 'help.livePlayersLabel')}`,
          value: `**${playersText}**`,
          inline: true,
        }
      )
      .setFooter({ text: t(lang, 'common.footer') })
      .setTimestamp();

    const linksRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel(t(lang, 'help.btnWebsite'))
        .setEmoji('🌐')
        .setStyle(ButtonStyle.Link)
        .setURL(config.websiteUrl),
      new ButtonBuilder()
        .setLabel(t(lang, 'help.btnTopgg'))
        .setEmoji('⭐')
        .setStyle(ButtonStyle.Link)
        .setURL(topggUrl),
      new ButtonBuilder()
        .setLabel(t(lang, 'help.btnInvite'))
        .setEmoji('➕')
        .setStyle(ButtonStyle.Link)
        .setURL(inviteUrl),
      new ButtonBuilder()
        .setLabel('GitHub')
        .setEmoji('💻')
        .setStyle(ButtonStyle.Link)
        .setURL(config.githubUrl)
    );

    await interaction.reply({ embeds: [embed], components: [linksRow], flags: MessageFlags.Ephemeral });
  },
};
