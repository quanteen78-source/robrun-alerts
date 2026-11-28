import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { t } from '../i18n/index.js';
import { store } from '../storage/store.js';
import { buildHeistEmbed, buildItemEmbed, buildMapEmbed, guideData } from '../services/guideService.js';

export const guideCommand = {
  data: new SlashCommandBuilder()
    .setName('guide')
    .setDescription('Search the ROB RUN Item, Map & Heist database')
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName('item')
        .setDescription('Look up a ROB RUN weapon, armor, tool, valuable, or vehicle')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('Item name').setRequired(true).setAutocomplete(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('map')
        .setDescription('Look up a ROB RUN map district or hub')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('Map or district name').setRequired(true).setAutocomplete(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('heist')
        .setDescription('Look up a ROB RUN heist target')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('Heist location name').setRequired(true).setAutocomplete(true)
        )
    ),

  async autocomplete(interaction) {
    const sub = interaction.options.getSubcommand();
    const focused = interaction.options.getFocused().toLowerCase();

    const pool = sub === 'item' ? guideData.items : sub === 'map' ? guideData.maps : guideData.heists;
    const filtered = pool
      .filter((entry) => entry.name.toLowerCase().includes(focused) || entry.id.includes(focused))
      .slice(0, 25)
      .map((entry) => ({ name: entry.name, value: entry.id }));

    await interaction.respond(filtered);
  },

  async execute(interaction) {
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;
    const sub = interaction.options.getSubcommand();
    const query = interaction.options.getString('name', true).toLowerCase();

    if (sub === 'item') {
      const found = guideData.items.find((i) => i.id === query || i.name.toLowerCase().includes(query));
      if (!found) {
        await interaction.reply({ content: t(lang, 'guide.notFound'), flags: MessageFlags.Ephemeral });
        return;
      }
      await interaction.reply({ embeds: [buildItemEmbed(found, lang)] });
      return;
    }

    if (sub === 'map') {
      const found = guideData.maps.find((m) => m.id === query || m.name.toLowerCase().includes(query));
      if (!found) {
        await interaction.reply({ content: t(lang, 'guide.notFound'), flags: MessageFlags.Ephemeral });
        return;
      }
      await interaction.reply({ embeds: [buildMapEmbed(found, lang)] });
      return;
    }

    const found = guideData.heists.find((h) => h.id === query || h.name.toLowerCase().includes(query));
    if (!found) {
      await interaction.reply({ content: t(lang, 'guide.notFound'), flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.reply({ embeds: [buildHeistEmbed(found, lang)] });
  },
};
