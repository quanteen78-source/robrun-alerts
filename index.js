import { Client, Events, GatewayIntentBits, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { config, validateConfig } from './config.js';
import { startHealthServer } from './server.js';
import { store } from './storage/store.js';
import { t } from './i18n/index.js';
import { commandMap, registerSlashCommands } from './commands/index.js';
import { buildSetupHubPayload, buildWipeSetupModal } from './commands/setup.js';
import { getLastKnownPlayerCount, fetchLatestNews } from './services/steamService.js';
import { startPresenceLoop, stopPresenceLoop } from './services/presenceService.js';
import { startNewsLoop, stopNewsLoop } from './services/newsService.js';
import { startStatusLoop, stopStatusLoop } from './services/statusService.js';
import { handleRelayMessage } from './services/relayService.js';
import {
  deployWipeTracker,
  refreshWipePanelMessage,
  startWipeLoop,
  stopWipeLoop,
} from './services/wipeService.js';
import {
  buildCategorySelectMenu,
  buildHeistEmbed,
  buildItemEmbed,
  buildMapEmbed,
  deployGuidePanel,
  guideData,
  refreshGuidePanelMessage,
} from './services/guideService.js';

validateConfig();

const intents = [GatewayIntentBits.Guilds];
if (config.enableMessageRelay) {
  intents.push(GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent);
}

const client = new Client({ intents });

const httpServer = startHealthServer(() => ({
  botReady: client.isReady(),
  botTag: client.user?.tag || null,
  guildCount: client.guilds?.cache?.size || 0,
  storageMode: store.mode,
  steamAppId: config.steamAppId,
  livePlayers: getLastKnownPlayerCount(),
}));

function hasManageGuild(interaction) {
  return interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`[Discord] Logged in as ${readyClient.user.tag} across ${readyClient.guilds.cache.size} server(s).`);
  startPresenceLoop(readyClient);
  startNewsLoop(readyClient);
  startStatusLoop(readyClient);
  startWipeLoop(readyClient);
});

if (config.enableMessageRelay) {
  client.on(Events.MessageCreate, (message) => {
    handleRelayMessage(message).catch((err) => console.warn('[Relay] Unhandled error:', err.message));
  });
}

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    // 1. Slash command autocomplete
    if (interaction.isAutocomplete()) {
      const cmd = commandMap.get(interaction.commandName);
      if (cmd?.autocomplete) {
        await cmd.autocomplete(interaction);
      }
      return;
    }

    // 2. Slash commands
    if (interaction.isChatInputCommand()) {
      const cmd = commandMap.get(interaction.commandName);
      if (!cmd) return;
      await cmd.execute(interaction);
      return;
    }

    if (!interaction.guildId) return;
    const guildCfg = store.getGuild(interaction.guildId);
    const lang = guildCfg.language;

    // 3. Setup Hub & Guide Panel Buttons
    if (interaction.isButton()) {
      const id = interaction.customId;

      // Public Guide Panel buttons (any member can click)
      if (id === 'guide_open_items' || id === 'guide_open_maps' || id === 'guide_open_heists') {
        const type = id.replace('guide_open_', '');
        const row = buildCategorySelectMenu(type, lang);
        await interaction.reply({
          content: t(lang, 'guide.chooseFromMenu'),
          components: [row],
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      // Admin Setup Hub buttons
      if (id.startsWith('setup_btn_')) {
        if (!hasManageGuild(interaction)) {
          await interaction.reply({ content: t(lang, 'common.adminOnly'), flags: MessageFlags.Ephemeral });
          return;
        }

        if (id === 'setup_btn_wipe_modal') {
          await interaction.showModal(buildWipeSetupModal(lang));
          return;
        }

        if (id === 'setup_btn_news_here') {
          const latest = await fetchLatestNews(1).catch(() => []);
          const updated = await store.updateGuild(interaction.guildId, (draft) => {
            draft.news.enabled = true;
            draft.news.channelId = interaction.channelId;
            draft.news.lastNewsGid = latest[0]?.gid || draft.news.lastNewsGid || null;
            return draft;
          });
          await interaction.update(buildSetupHubPayload(updated, interaction.channel));
          await interaction.followUp({
            content: t(updated.language, 'news.setupSuccess', {
              channelId: interaction.channelId,
              role: t(updated.language, 'common.none'),
            }),
            flags: MessageFlags.Ephemeral,
          });
          return;
        }

        if (id === 'setup_btn_disable_news') {
          const updated = await store.updateGuild(interaction.guildId, (draft) => {
            draft.news.enabled = false;
            draft.news.channelId = null;
            return draft;
          });
          await interaction.update(buildSetupHubPayload(updated, interaction.channel));
          return;
        }

        if (id === 'setup_btn_disable_wipe') {
          const updated = await store.updateGuild(interaction.guildId, (draft) => {
            draft.wipe.enabled = false;
            return draft;
          });
          await interaction.update(buildSetupHubPayload(updated, interaction.channel));
          return;
        }

        if (id === 'setup_btn_guide_here') {
          await deployGuidePanel(interaction.guildId, interaction.channel, lang);
          const updated = store.getGuild(interaction.guildId);
          await interaction.update(buildSetupHubPayload(updated, interaction.channel));
          await interaction.followUp({
            content: t(lang, 'guide.setupSuccess', { channelId: interaction.channelId }),
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
      }
    }

    // 4. Select Menus (Language switcher & Guide lookups)
    if (interaction.isStringSelectMenu()) {
      const id = interaction.customId;
      const value = interaction.values[0];

      if (id === 'setup_select_lang') {
        if (!hasManageGuild(interaction)) {
          await interaction.reply({ content: t(lang, 'common.adminOnly'), flags: MessageFlags.Ephemeral });
          return;
        }

        const updated = await store.updateGuild(interaction.guildId, (draft) => {
          draft.language = value;
          return draft;
        });

        await Promise.all([
          refreshGuidePanelMessage(interaction.client, updated),
          refreshWipePanelMessage(interaction.client, updated),
        ]);

        await interaction.update(buildSetupHubPayload(updated, interaction.channel));
        return;
      }

      if (id === 'guide_select_item') {
        const item = guideData.items.find((i) => i.id === value);
        if (!item) return;
        await interaction.update({
          content: null,
          embeds: [buildItemEmbed(item, lang)],
          components: [buildCategorySelectMenu('items', lang)],
        });
        return;
      }

      if (id === 'guide_select_map') {
        const mapEntry = guideData.maps.find((m) => m.id === value);
        if (!mapEntry) return;
        await interaction.update({
          content: null,
          embeds: [buildMapEmbed(mapEntry, lang)],
          components: [buildCategorySelectMenu('maps', lang)],
        });
        return;
      }

      if (id === 'guide_select_heist') {
        const heist = guideData.heists.find((h) => h.id === value);
        if (!heist) return;
        await interaction.update({
          content: null,
          embeds: [buildHeistEmbed(heist, lang)],
          components: [buildCategorySelectMenu('heists', lang)],
        });
        return;
      }
    }

    // 5. Modals (Wipe Setup from /setup Hub)
    if (interaction.isModalSubmit() && interaction.customId === 'setup_modal_wipe') {
      if (!hasManageGuild(interaction)) {
        await interaction.reply({ content: t(lang, 'common.adminOnly'), flags: MessageFlags.Ephemeral });
        return;
      }

      const stateName = interaction.fields.getTextInputValue('wipe_state').trim() || 'EU-01';
      const days = Number(interaction.fields.getTextInputValue('wipe_days'));
      const hours = Number(interaction.fields.getTextInputValue('wipe_hours'));
      const minutes = Number(interaction.fields.getTextInputValue('wipe_minutes'));

      const valid =
        Number.isFinite(days) &&
        Number.isFinite(hours) &&
        Number.isFinite(minutes) &&
        days >= 0 &&
        days <= 7 &&
        hours >= 0 &&
        hours <= 23 &&
        minutes >= 0 &&
        minutes <= 59;

      const totalMs = ((days || 0) * 24 * 60 + (hours || 0) * 60 + (minutes || 0)) * 60 * 1000;

      if (!valid || totalMs < 60_000) {
        await interaction.reply({ content: t(lang, 'setup.wipeInvalidTime'), flags: MessageFlags.Ephemeral });
        return;
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const region = stateName.toUpperCase().startsWith('US') ? 'US' : 'EU';

      await deployWipeTracker(interaction.client, interaction.guildId, interaction.channel, {
        stateName,
        region,
        wipeAt: Date.now() + totalMs,
        roleId: null,
        autoRepeat: true,
      });

      await interaction.editReply({
        content: t(lang, 'wipe.setupSuccess', { state: stateName, channelId: interaction.channelId }),
      });
    }
  } catch (err) {
    console.error('[Interaction] Error handling interaction:', err);
    const fallbackLang = interaction.guildId ? store.getGuild(interaction.guildId).language : config.defaultLang;
    const msg = t(fallbackLang, 'common.unknownError');
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => {});
    } else if (interaction.isRepliable()) {
      await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
});

async function bootstrap() {
  await store.init();
  await registerSlashCommands();
  await client.login(config.discordToken);
}

async function shutdown(signal) {
  console.log(`[System] Received ${signal}, shutting down gracefully...`);
  stopPresenceLoop();
  stopNewsLoop();
  stopStatusLoop();
  stopWipeLoop();
  client.destroy();
  await store.close();
  httpServer.close(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

bootstrap().catch((err) => {
  console.error('[Startup] Fatal error:', err);
  process.exit(1);
});
