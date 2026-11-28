import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { SUPPORTED_LANGUAGES, getLanguageMeta, t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { refreshGuidePanelMessage } from '../services/guideService.js';
import { refreshWipePanelMessage } from '../services/wipeService.js';

export const languageCommand = {
  data: new SlashCommandBuilder()
    .setName('language')
    .setDescription('Change the bot language for this server')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setDMPermission(false)
    .addStringOption((opt) =>
      opt
        .setName('lang')
        .setDescription('Select language')
        .setRequired(true)
        .addChoices(
          ...SUPPORTED_LANGUAGES.map((l) => ({
            name: `${l.emoji} ${l.nativeName} (${l.name})`,
            value: l.code,
          }))
        )
    ),

  async execute(interaction) {
    const chosen = interaction.options.getString('lang', true);
    const updated = await store.updateGuild(interaction.guildId, (draft) => {
      draft.language = chosen;
      return draft;
    });

    await Promise.all([
      refreshGuidePanelMessage(interaction.client, updated),
      refreshWipePanelMessage(interaction.client, updated),
    ]);

    const meta = getLanguageMeta(chosen);
    await interaction.reply({
      content: t(chosen, 'language.updated', { emoji: meta.emoji, name: meta.nativeName }),
      flags: MessageFlags.Ephemeral,
    });
  },
};
