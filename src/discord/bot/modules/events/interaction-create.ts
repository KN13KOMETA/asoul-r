// SPDX-FileCopyrightText: 2026 KN13KOMETA <kn13kometa@gmail.com>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Events } from "discord.js";
import type { DiscordBotModule } from "@/discord/bot/module.js";
import { type CustomIdData, decodeCustomId } from "@/discord/interaction.js";
import { createFileLogger } from "@/logger.js";

const flogger = createFileLogger(import.meta.filename);

export default (async (data) => {
  data.client.on(Events.InteractionCreate, async (interaction) => {
    const { localeStorage, interactions } = data;
    let execute: Function | undefined;
    let name: string | null = null;
    let customIdData: CustomIdData | null = null;
    let interactionType = "";

    if (interaction.isChatInputCommand()) {
      interactionType = "command";
      name = interaction.commandName;
      execute = interactions.commands.get(name)?.execute;
    } else if (interaction.isContextMenuCommand()) {
      interactionType = "contextMenu";
      name = interaction.commandName;
      execute = interactions.contextMenus.get(name)?.execute;
    } else if (interaction.isPrimaryEntryPointCommand()) {
      interactionType = "entryPoint";
      name = interaction.commandName;
      execute = interactions.entryPoints.get(name)?.execute;
    } else if (interaction.isAutocomplete()) {
      interactionType = "autocomplete";
      name = interaction.commandName;
      execute = interactions.autocompletes.get(name)?.execute;
    } else if (interaction.isButton()) {
      interactionType = "button";
      decodeCustomId(interaction.customId).match(
        (data) => {
          customIdData = data;
          execute = interactions.buttons.get(data.prefix)?.execute;
        },
        (err) => flogger.info(err),
      );
    } else if (interaction.isModalSubmit()) {
      interactionType = "modal";
      decodeCustomId(interaction.customId).match(
        (data) => {
          customIdData = data;
          execute = interactions.modals.get(data.prefix)?.execute;
        },
        (err) => flogger.info(err),
      );
    } else if (interaction.isAnySelectMenu()) {
      interactionType = "selectmenu";
      decodeCustomId(interaction.customId).match(
        (data) => {
          customIdData = data;
          execute = interactions.selectMenus.get(data.prefix)?.execute;
        },
        (err) => flogger.info(err),
      );
    }

    const interactionLogger =
      name != null
        ? flogger.child({ interactionType, commandName: name })
        : flogger.child({ interactionType, customIdData });

    if (!execute) {
      interactionLogger.error(`Interaction not found.`);
      return;
    }

    const discordLocale = interaction.guildLocale || interaction.locale;

    await localeStorage.run(
      discordLocale,
      async () =>
        await execute?.(interaction).match(
          () => {},
          async (err: unknown) => {
            interactionLogger.error(err);
            // NOTE: Maybe add a webhook here
          },
        ),
    );
  });
}) satisfies DiscordBotModule;
