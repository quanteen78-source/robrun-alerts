import { EmbedBuilder } from 'discord.js';
import { config } from '../config.js';
import { store } from '../storage/store.js';
import { t } from '../i18n/index.js';
import { fetchPlayerCount, getLastKnownPlayerCount } from './steamService.js';
import { translateText } from './translateService.js';

const EPIC_SUMMARY_URL = 'https://status.epicgames.com/api/v2/summary.json';

// Rolling player count window (~30 minutes)
const playerHistory = [];
const MAX_HISTORY_MS = 30 * 60 * 1000;

const state = {
  gameOutageActive: false,
  preDropBaseline: null,
  lastGameAlertAt: 0,
  eosStatus: 'operational', // operational | degraded_performance | partial_outage | major_outage | under_maintenance
  eosDescription: 'All Systems Operational',
  eosActiveIncidents: [],
  lastEosAlertKey: null,
  lastCheckedAt: null,
};

let timer = null;

function recordPlayerSample(count) {
  const now = Date.now();
  playerHistory.push({ ts: now, count });
  while (playerHistory.length > 0 && now - playerHistory[0].ts > MAX_HISTORY_MS) {
    playerHistory.shift();
  }
}

function getRecentPeak(windowMs = 15 * 60 * 1000) {
  const cutoff = Date.now() - windowMs;
  const recent = playerHistory.filter((s) => s.ts >= cutoff);
  if (recent.length < 2) return null;
  return Math.max(...recent.map((s) => s.count));
}

export async function fetchEosSummary() {
  const res = await fetch(EPIC_SUMMARY_URL, {
    headers: { 'User-Agent': 'RobRunAlertsBot/1.0' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Epic Status HTTP ${res.status}`);
  const data = await res.json();

  const components = Array.isArray(data?.components) ? data.components : [];
  const eosComponents = components.filter((c) => /epic online services|\beos\b|easy anti-cheat|\beac\b/i.test(c.name || ''));

  const severityRank = {
    operational: 0,
    under_maintenance: 1,
    degraded_performance: 2,
    partial_outage: 3,
    major_outage: 4,
  };

  let worstStatus = 'operational';
  for (const comp of eosComponents) {
    const s = comp.status || 'operational';
    if ((severityRank[s] ?? 0) > (severityRank[worstStatus] ?? 0)) {
      worstStatus = s;
    }
  }

  const incidents = Array.isArray(data?.incidents) ? data.incidents : [];
  const maintenances = Array.isArray(data?.scheduled_maintenances) ? data.scheduled_maintenances : [];

  const relevantEvents = [...incidents, ...maintenances].filter((ev) => {
    const hay = `${ev.name || ''} ${(ev.components || []).map((c) => c.name).join(' ')}`;
    return /epic online services|\beos\b|easy anti-cheat|\beac\b|login|matchmaking|all services/i.test(hay);
  });

  state.eosStatus = worstStatus;
  state.eosDescription = data?.status?.description || 'Operational';
  state.eosActiveIncidents = relevantEvents.map((ev) => ({
    id: ev.id,
    name: ev.name,
    status: ev.status,
    impact: ev.impact,
    url: ev.shortlink || 'https://status.epicgames.com/',
  }));
  state.lastCheckedAt = Date.now();

  return {
    eosStatus: state.eosStatus,
    eosDescription: state.eosDescription,
    eosActiveIncidents: state.eosActiveIncidents,
  };
}

export function getLiveServerStatus() {
  const livePlayers = getLastKnownPlayerCount();
  const recentPeak = getRecentPeak(15 * 60 * 1000);
  return {
    livePlayers,
    recentPeak,
    gameOutageActive: state.gameOutageActive,
    eosStatus: state.eosStatus,
    eosDescription: state.eosDescription,
    eosActiveIncidents: state.eosActiveIncidents,
    lastCheckedAt: state.lastCheckedAt,
  };
}

async function broadcastToNewsGuilds(client, buildEmbedForLang) {
  const guilds = store
    .getAllGuilds()
    .filter((g) => g.news?.enabled && g.news?.channelId && g.news?.statusAlerts !== false);

  for (const guildCfg of guilds) {
    try {
      const channel = await client.channels.fetch(guildCfg.news.channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) continue;

      const embed = await buildEmbedForLang(guildCfg.language);
      const content = guildCfg.news.roleId ? `<@&${guildCfg.news.roleId}>` : undefined;
      await channel.send({ content, embeds: [embed] });
    } catch (err) {
      console.warn(`[Status] Failed broadcasting alert to guild ${guildCfg.guildId}:`, err.message);
    }
  }
}

export async function pollServerStatus(client) {
  // 1. Check Steam player count drop / recovery
  try {
    const count = await fetchPlayerCount();
    recordPlayerSample(count);

    const recentPeak = getRecentPeak(15 * 60 * 1000);
    const now = Date.now();

    if (!state.gameOutageActive && recentPeak && recentPeak >= 500) {
      const dropRatio = (recentPeak - count) / recentPeak;
      // Trigger if sudden >= 45% drop within 15 minutes (cooldown 30 min)
      if (dropRatio >= 0.45 && now - state.lastGameAlertAt > 30 * 60 * 1000) {
        state.gameOutageActive = true;
        state.preDropBaseline = recentPeak;
        state.lastGameAlertAt = now;
        const dropPct = Math.round(dropRatio * 100);

        await broadcastToNewsGuilds(client, async (lang) =>
          new EmbedBuilder()
            .setColor(0xef4444)
            .setTitle(`🚨 ${t(lang, 'status.outageDetectedTitle')}`)
            .setDescription(
              t(lang, 'status.outageDetectedDesc', {
                before: new Intl.NumberFormat('en-US').format(recentPeak),
                after: new Intl.NumberFormat('en-US').format(count),
                dropPct,
              })
            )
            .setFooter({ text: t(lang, 'common.footer') })
            .setTimestamp()
        );
      }
    } else if (state.gameOutageActive && state.preDropBaseline) {
      // Recover when player count climbs back >= 75% of baseline or after 90 min
      const recovered = count >= state.preDropBaseline * 0.75;
      const expired = now - state.lastGameAlertAt > 90 * 60 * 1000;

      if (recovered) {
        state.gameOutageActive = false;
        state.preDropBaseline = null;

        await broadcastToNewsGuilds(client, async (lang) =>
          new EmbedBuilder()
            .setColor(0x22c55e)
            .setTitle(`✅ ${t(lang, 'status.recoveredTitle')}`)
            .setDescription(
              t(lang, 'status.recoveredDesc', {
                count: new Intl.NumberFormat('en-US').format(count),
              })
            )
            .setFooter({ text: t(lang, 'common.footer') })
            .setTimestamp()
        );
      } else if (expired) {
        state.gameOutageActive = false;
        state.preDropBaseline = null;
      }
    }
  } catch (err) {
    console.warn('[Status] Steam player check failed:', err.message);
  }

  // 2. Check Epic Online Services (EOS / EAC) official status
  try {
    const prevStatus = state.eosStatus;
    const { eosStatus, eosActiveIncidents } = await fetchEosSummary();
    const isDegraded = eosStatus !== 'operational' || eosActiveIncidents.length > 0;
    const alertKey = isDegraded
      ? `${eosStatus}:${eosActiveIncidents.map((i) => i.id).join(',')}`
      : 'operational';

    if (isDegraded && alertKey !== state.lastEosAlertKey) {
      state.lastEosAlertKey = alertKey;
      const rawIncidentTitle = eosActiveIncidents[0]?.name || eosStatus.replace(/_/g, ' ');
      const incidentUrl = eosActiveIncidents[0]?.url || 'https://status.epicgames.com/';

      await broadcastToNewsGuilds(client, async (lang) => {
        const translatedTitle = await translateText(rawIncidentTitle, lang, `eos_${alertKey}`);
        return new EmbedBuilder()
          .setColor(0xf97316)
          .setTitle(`⚠️ ${t(lang, 'status.eosIssueTitle')}`)
          .setURL(incidentUrl)
          .setDescription(
            t(lang, 'status.eosIssueDesc', {
              details: translatedTitle || rawIncidentTitle,
              url: incidentUrl,
            })
          )
          .setFooter({ text: t(lang, 'common.footer') })
          .setTimestamp();
      });
    } else if (!isDegraded && prevStatus !== 'operational' && state.lastEosAlertKey && state.lastEosAlertKey !== 'operational') {
      state.lastEosAlertKey = 'operational';
      await broadcastToNewsGuilds(client, async (lang) =>
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle(`✅ ${t(lang, 'status.eosRecoveredTitle')}`)
          .setDescription(t(lang, 'status.eosRecoveredDesc'))
          .setFooter({ text: t(lang, 'common.footer') })
          .setTimestamp()
      );
    }
  } catch (err) {
    console.warn('[Status] EOS status check failed:', err.message);
  }
}

export function startStatusLoop(client) {
  setTimeout(() => pollServerStatus(client), 20000);
  if (timer) clearInterval(timer);
  timer = setInterval(() => pollServerStatus(client), config.statusPollMs);
}

export function stopStatusLoop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
