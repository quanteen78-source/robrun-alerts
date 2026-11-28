import { ActivityType } from 'discord.js';
import { config } from '../config.js';
import { fetchPlayerCount } from './steamService.js';

let timer = null;

export async function updatePresence(client) {
  if (!client.user) return;
  try {
    const count = await fetchPlayerCount();
    const formattedCount = new Intl.NumberFormat('en-US').format(count);
    const statusText = config.statusTemplate.replace('{count}', formattedCount);

    client.user.setPresence({
      status: 'online',
      activities: [
        {
          name: statusText,
          type: ActivityType.Playing,
        },
      ],
    });
  } catch (err) {
    console.warn('[Presence] Failed to update Steam player count:', err.message);
  }
}

export function startPresenceLoop(client) {
  updatePresence(client);
  if (timer) clearInterval(timer);
  timer = setInterval(() => updatePresence(client), config.playerPollMs);
}

export function stopPresenceLoop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
