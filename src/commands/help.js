import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getLanguageMeta, t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { getLastKnownPlayerCount } from '../services/steamService.js';

export const helpCommand = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all ROB RUN bot commands and current server setup')
    .setDMPermission(false),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;
    const langMeta = getLanguageMeta(lang);
    const livePlayers = getLastKnownPlayerCount();
    const playersText =
      typeof livePlayers === 'number' ? new Intl.NumberFormat('en-US').format(livePlayers) : '...';

    const embed = new EmbedBuilder()
      .setColor(0x3b82f6)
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

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
