import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { computeNextRegionLaunchMs, deployWipeTracker } from '../services/wipeService.js';

export const setupWipeCommand = {
  data: new SlashCommandBuilder()
    .setName('setup-wipe')
    .setDescription('Configure the 7-day Federal Raid (Wipe) countdown & reminder alerts in this channel')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('start')
        .setDescription('Deploy a live 7-day Federal Raid countdown & alerts in this channel')
        .addStringOption((opt) =>
          opt.setName('state').setDescription('ROB RUN State / Server name (e.g. EU-14)').setRequired(true)
        )
        .addStringOption((opt) =>
          opt
            .setName('region')
            .setDescription('Server region (EU = 17:00 UTC, US = 01:00 UTC)')
            .setRequired(false)
            .addChoices({ name: 'EU (17:00 UTC)', value: 'EU' }, { name: 'US East (01:00 UTC)', value: 'US' })
        )
        .addIntegerOption((opt) =>
          opt.setName('days').setDescription('Days remaining on your State (0 - 7)').setMinValue(0).setMaxValue(7)
        )
        .addIntegerOption((opt) =>
          opt.setName('hours').setDescription('Hours remaining (0 - 23)').setMinValue(0).setMaxValue(23)
        )
        .addIntegerOption((opt) =>
          opt.setName('minutes').setDescription('Minutes remaining (0 - 59)').setMinValue(0).setMaxValue(59)
        )
        .addRoleOption((opt) =>
          opt.setName('role').setDescription('Optional role to ping on wipe alerts').setRequired(false)
        )
        .addBooleanOption((opt) =>
          opt
            .setName('auto_repeat')
            .setDescription('Automatically start the next 7-day cycle after Federal Raid (default: true)')
            .setRequired(false)
        )
    )
    .addSubcommand((sub) => sub.setName('disable').setDescription('Disable Federal Raid countdown & alerts')),

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;
    const sub = interaction.options.getSubcommand();

    if (sub === 'disable') {
      await store.updateGuild(interaction.guildId, (draft) => {
        draft.wipe.enabled = false;
        return draft;
      });
      await interaction.reply({ content: t(lang, 'wipe.disabled'), flags: MessageFlags.Ephemeral });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const stateName = interaction.options.getString('state', true).trim();
    const region = interaction.options.getString('region') || 'EU';
    const days = interaction.options.getInteger('days');
    const hours = interaction.options.getInteger('hours');
    const minutes = interaction.options.getInteger('minutes');
    const role = interaction.options.getRole('role');
    const autoRepeat = interaction.options.getBoolean('auto_repeat') ?? true;

    let wipeAt;
    if (days === null && hours === null && minutes === null) {
      wipeAt = computeNextRegionLaunchMs(region);
    } else {
      const totalMs = ((days || 0) * 24 * 60 + (hours || 0) * 60 + (minutes || 0)) * 60 * 1000;
      if (totalMs < 60_000) {
        await interaction.editReply({ content: t(lang, 'setup.wipeInvalidTime') });
        return;
      }
      wipeAt = Date.now() + totalMs;
    }

    await deployWipeTracker(interaction.client, interaction.guildId, interaction.channel, {
      stateName,
      region,
      wipeAt,
      roleId: role?.id || null,
      autoRepeat,
    });

    await interaction.editReply({
      content: t(lang, 'wipe.setupSuccess', { state: stateName, channelId: interaction.channelId }),
    });
  },
};
