// SPDX-FileCopyrightText: 2026 KN13KOMETA <kn13kometa@gmail.com>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

// TODO: Create deploy interactions instead

import { REST, Routes } from "discord.js";
import { ResultAsync } from "resultar";
import { parseEnvConfigOrExit } from "@/config/env.js";
import {
  type DiscordCommandInteraction,
  type DiscordContextMenuInteraction,
  discordLoadInteractions,
  interactionsDir,
} from "@/discord/interaction.js";
import { createFileLogger } from "@/logger.js";

const flogger = createFileLogger(import.meta.filename);
const env = await parseEnvConfigOrExit(flogger, process.env);

const interactions = await discordLoadInteractions(interactionsDir).match(
  (ok) => ok,
  (err) => {
    flogger.error(err);
    process.exit(1);
  },
);

// TODO: Primary entry points
const commands = [interactions.commands, interactions.contextMenus].flatMap(
  (commands) =>
    Array.from<DiscordCommandInteraction | DiscordContextMenuInteraction>(
      commands.values(),
    ),
);

const rest = new REST().setToken(env.DISCORD_BOT_TOKEN);
const route =
  env.NODE_ENV === "development"
    ? Routes.applicationGuildCommands(
        env.DISCORD_APPLICATION_ID,
        env.DISCORD_GUILD_ID,
      )
    : Routes.applicationCommands(env.DISCORD_APPLICATION_ID);

const body = {
  body: commands.map((command) => command.data.toJSON()),
};

const respond = await ResultAsync.fromPromise(
  rest.put(route, body),
  (err) => err,
);

if (respond.isErr()) {
  flogger.error(respond.error);
  process.exit(1);
}

flogger.info(`Deployed ${commands.length} commands.`);
