import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { fetchEosSummary, getLiveServerStatus } from '../services/statusService.js';
import { fetchPlayerCount } from '../services/steamService.js';

export const statusCommand = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Check live ROB RUN server status, player count & Epic Online Services health')
    .setDMPermission(false),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;

    await interaction.deferReply();

    await Promise.allSettled([fetchPlayerCount(), fetchEosSummary()]);
    const info = getLiveServerStatus();

    const playersText =
      typeof info.livePlayers === 'number'
        ? new Intl.NumberFormat('en-US').format(info.livePlayers)
        : t(lang, 'common.notSet');

    const eosHealthy = info.eosStatus === 'operational' && info.eosActiveIncidents.length === 0;
    const gameHealthy = !info.gameOutageActive;

    const overallColor = !gameHealthy ? 0xef4444 : !eosHealthy ? 0xf97316 : 0x22c55e;
    const gameBadge = gameHealthy ? `🟢 ${t(lang, 'status.operational')}` : `🔴 ${t(lang, 'status.possibleOutage')}`;
    const eosBadge = eosHealthy ? `🟢 ${t(lang, 'status.operational')}` : `🟠 ${t(lang, 'status.degraded')}`;

    const embed = new EmbedBuilder()
      .setColor(overallColor)
      .setTitle(`📡 ${t(lang, 'status.cmdTitle')}`)
      .addFields(
        { name: t(lang, 'status.gameServersLabel'), value: gameBadge, inline: true },
        { name: t(lang, 'status.eosLabel'), value: eosBadge, inline: true },
        { name: `🎮 ${t(lang, 'help.livePlayersLabel')}`, value: `**${playersText}**`, inline: true }
      )
      .setFooter({ text: t(lang, 'common.footer') })
      .setTimestamp();

    if (info.eosActiveIncidents.length > 0) {
      const incidentLines = info.eosActiveIncidents
        .slice(0, 3)
        .map((ev) => `• [${ev.name}](${ev.url}) (${ev.status})`)
        .join('\n');
      embed.addFields({ name: `⚠️ ${t(lang, 'status.activeIncidentsLabel')}`, value: incidentLines });
    }

    await interaction.editReply({ embeds: [embed] });
  },
};
