import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import { store } from '../storage/store.js';
import { t } from '../i18n/index.js';

const CYCLE_MS = 7 * 24 * 60 * 60 * 1000;
const ALERT_THRESHOLDS = [
  { minutes: 1440, key: 'wipe.alert24h' },
  { minutes: 360, key: 'wipe.alert6h' },
  { minutes: 60, key: 'wipe.alert1h' },
  { minutes: 15, key: 'wipe.alert15m' },
  { minutes: 0, key: 'wipe.alertNow' },
];

let timer = null;
let tickCounter = 0;

function buildProgressBar(wipeAtMs, cycleDays = 7) {
  const totalMs = cycleDays * 24 * 60 * 60 * 1000;
  const remaining = Math.max(0, wipeAtMs - Date.now());
  const elapsed = Math.min(totalMs, Math.max(0, totalMs - remaining));
  const ratio = totalMs > 0 ? elapsed / totalMs : 1;
  const pct = Math.round(ratio * 100);
  const filled = Math.round(ratio * 12);
  const bar = '🟥'.repeat(filled) + '⬛'.repeat(12 - filled);
  return `${bar} **${pct}%**`;
}

export function buildWipePanelEmbed(wipeCfg, lang) {
  const unix = Math.floor(wipeCfg.wipeAt / 1000);
  const remainingMs = Math.max(0, wipeCfg.wipeAt - Date.now());
  const color = remainingMs <= 3600_000 ? 0xef4444 : remainingMs <= 86400_000 ? 0xf97316 : 0x22c55e;

  return new EmbedBuilder()
    .setColor(color)
    .setTitle(t(lang, 'wipe.panelTitle'))
    .addFields(
      { name: t(lang, 'wipe.stateLabel'), value: `**${wipeCfg.stateName}**`, inline: true },
      { name: t(lang, 'wipe.regionLabel'), value: wipeCfg.region || 'EU', inline: true },
      { name: t(lang, 'common.role'), value: wipeCfg.roleId ? `<@&${wipeCfg.roleId}>` : t(lang, 'common.none'), inline: true },
      { name: t(lang, 'wipe.remainingLabel'), value: `⏳ <t:${unix}:R>`, inline: true },
      { name: t(lang, 'wipe.exactDateLabel'), value: `📅 <t:${unix}:F>`, inline: true },
      {
        name: t(lang, 'wipe.autoRepeatLabel'),
        value: wipeCfg.autoRepeat ? t(lang, 'common.yes') : t(lang, 'common.no'),
        inline: true,
      },
      { name: t(lang, 'wipe.cycleProgressLabel'), value: buildProgressBar(wipeCfg.wipeAt, wipeCfg.cycleDays || 7) }
    )
    .setFooter({ text: t(lang, 'common.footer') })
    .setTimestamp();
}

export async function refreshWipePanelMessage(client, guildCfg) {
  if (!guildCfg.wipe?.enabled || !guildCfg.wipe?.channelId || !guildCfg.wipe?.messageId || !guildCfg.wipe?.wipeAt) {
    return;
  }

  try {
    const channel = await client.channels.fetch(guildCfg.wipe.channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    const message = await channel.messages.fetch(guildCfg.wipe.messageId).catch(() => null);
    if (!message) return;

    const embed = buildWipePanelEmbed(guildCfg.wipe, guildCfg.language);
    await message.edit({ embeds: [embed] });
  } catch (err) {
    console.warn(`[Wipe] Could not refresh panel for guild ${guildCfg.guildId}:`, err.message);
  }
}

export async function deployWipeTracker(client, guildId, channel, options) {
  const { stateName, region, wipeAt, roleId, autoRepeat } = options;
  const current = store.getGuild(guildId);

  // Pre-mark already-passed thresholds so we don't fire stale alerts immediately
  const remainingMinutes = (wipeAt - Date.now()) / 60000;
  const initialSentAlerts = ALERT_THRESHOLDS.filter((th) => th.minutes > 0 && remainingMinutes < th.minutes).map(
    (th) => th.minutes
  );

  const wipeCfg = {
    enabled: true,
    channelId: channel.id,
    messageId: null,
    roleId: roleId || null,
    stateName: stateName || 'EU-01',
    region: region || 'EU',
    wipeAt,
    cycleDays: 7,
    autoRepeat: autoRepeat !== false,
    sentAlerts: initialSentAlerts,
  };

  const embed = buildWipePanelEmbed(wipeCfg, current.language);
  const posted = await channel.send({ embeds: [embed] });
  wipeCfg.messageId = posted.id;

  await store.updateGuild(guildId, (draft) => {
    draft.wipe = wipeCfg;
    return draft;
  });

  return wipeCfg;
}

export async function tickWipeTrackers(client) {
  tickCounter += 1;
  const shouldRefreshPanels = tickCounter % 10 === 0; // Update progress bar every ~10 minutes
  const now = Date.now();

  const guilds = store.getAllGuilds().filter((g) => g.wipe?.enabled && g.wipe?.channelId && g.wipe?.wipeAt);

  for (const guildCfg of guilds) {
    try {
      const wipe = guildCfg.wipe;
      const remainingMinutes = (wipe.wipeAt - now) / 60000;

      let firedAny = false;
      const sentSet = new Set(wipe.sentAlerts || []);

      for (const threshold of ALERT_THRESHOLDS) {
        if (sentSet.has(threshold.minutes)) continue;

        const shouldFire =
          threshold.minutes === 0
            ? remainingMinutes <= 0
            : remainingMinutes <= threshold.minutes && remainingMinutes > threshold.minutes - 10;

        if (!shouldFire) continue;

        const channel = await client.channels.fetch(wipe.channelId).catch(() => null);
        if (channel && channel.isTextBased()) {
          const mention = wipe.roleId ? `<@&${wipe.roleId}>` : undefined;
          let description = t(guildCfg.language, threshold.key, { state: wipe.stateName });

          if (threshold.minutes === 0 && wipe.autoRepeat) {
            description += `\n\n🔄 ${t(guildCfg.language, 'wipe.alertAutoRolled')}`;
          }

          const alertEmbed = new EmbedBuilder()
            .setColor(threshold.minutes === 0 ? 0xef4444 : 0xf97316)
            .setTitle(t(guildCfg.language, 'wipe.alertTitle', { state: wipe.stateName }))
            .setDescription(description)
            .setFooter({ text: t(guildCfg.language, 'common.footer') })
            .setTimestamp();

          await channel.send({ content: mention, embeds: [alertEmbed] });
        }

        sentSet.add(threshold.minutes);
        firedAny = true;
      }

      if (remainingMinutes <= 0 && wipe.autoRepeat) {
        let nextWipeAt = wipe.wipeAt + CYCLE_MS;
        while (nextWipeAt <= now) {
          nextWipeAt += CYCLE_MS;
        }
        const updated = await store.updateGuild(guildCfg.guildId, (draft) => {
          draft.wipe.wipeAt = nextWipeAt;
          draft.wipe.sentAlerts = [];
          return draft;
        });
        await refreshWipePanelMessage(client, updated);
      } else if (firedAny) {
        const updated = await store.updateGuild(guildCfg.guildId, (draft) => {
          draft.wipe.sentAlerts = Array.from(sentSet);
          return draft;
        });
        await refreshWipePanelMessage(client, updated);
      } else if (shouldRefreshPanels) {
        await refreshWipePanelMessage(client, guildCfg);
      }
    } catch (err) {
      console.warn(`[Wipe] Tick error for guild ${guildCfg.guildId}:`, err.message);
    }
  }
}

export function computeNextRegionLaunchMs(region) {
  // Official ROB RUN server launch hours: EU = 17:00 UTC, US East = 01:00 UTC
  const targetHourUtc = region === 'US' ? 1 : 17;
  const now = new Date();
  const next = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), targetHourUtc, 0, 0, 0)
  );
  // Schedule 7 days from today's launch hour (or next day if passed)
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  next.setUTCDate(next.getUTCDate() + 7);
  return next.getTime();
}

export function startWipeLoop(client) {
  if (timer) clearInterval(timer);
  timer = setInterval(() => tickWipeTrackers(client), config.wipeTickMs);
}

export function stopWipeLoop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
