import { REST, Routes } from 'discord.js';
import { config } from '../config.js';
import { setupCommand } from './setup.js';
import { languageCommand } from './language.js';
import { setupNewsCommand } from './setupNews.js';
import { setupWipeCommand } from './setupWipe.js';
import { setupGuideCommand } from './setupGuide.js';
import { guideCommand } from './guide.js';
import { helpCommand } from './help.js';
import { statusCommand } from './status.js';

export const commands = [
  setupCommand,
  languageCommand,
  setupNewsCommand,
  setupWipeCommand,
  setupGuideCommand,
  guideCommand,
  helpCommand,
  statusCommand,
];

export const commandMap = new Map(commands.map((cmd) => [cmd.data.name, cmd]));

export async function registerSlashCommands() {
  const rest = new REST({ version: '10' }).setToken(config.discordToken);
  const body = commands.map((cmd) => cmd.data.toJSON());

  if (config.discordGuildId) {
    await rest.put(Routes.applicationGuildCommands(config.discordClientId, config.discordGuildId), { body });
    console.log(`[Commands] Registered ${body.length} guild slash commands for ${config.discordGuildId}.`);
  } else {
    await rest.put(Routes.applicationCommands(config.discordClientId), { body });
    console.log(`[Commands] Registered ${body.length} global slash commands.`);
  }
}
