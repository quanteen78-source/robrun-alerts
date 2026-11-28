import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { deployGuidePanel } from '../services/guideService.js';

export const setupGuideCommand = {
  data: new SlashCommandBuilder()
    .setName('setup-guide')
    .setDescription('Deploy the permanent interactive ROB RUN Item, Map & Heist Guide panel in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await deployGuidePanel(interaction.guildId, interaction.channel, lang);

    await interaction.editReply({
      content: t(lang, 'guide.setupSuccess', { channelId: interaction.channelId }),
    });
  },
};
