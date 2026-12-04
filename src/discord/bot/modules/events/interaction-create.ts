// SPDX-FileCopyrightText: 2026 KN13KOMETA <kn13kometa@gmail.com>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Events } from "discord.js";
import type { DiscordBotModule } from "@/discord/bot/module.js";
import {
  type CustomIdData,
  type DiscordInteraction,
  decodeCustomId,
} from "@/discord/interaction.js";
import { createFileLogger } from "@/logger.js";

const flogger = createFileLogger(import.meta.filename);

export default (async (data) => {
  data.client.on(Events.InteractionCreate, async (interaction) => {
    const { localeStorage, interactions } = data;
    let name: string | null = null;
    let customIdData: CustomIdData | null = null;
    let interactionType = "";
    let targetInteraction: DiscordInteraction | null = null;

    if (interaction.isChatInputCommand()) {
      interactionType = "command";
      name = interaction.commandName;
      targetInteraction = interactions.commands.get(name) || null;
    } else if (interaction.isContextMenuCommand()) {
      interactionType = "contextMenu";
      name = interaction.commandName;
      targetInteraction = interactions.contextMenus.get(name) || null;
    } else if (interaction.isPrimaryEntryPointCommand()) {
      interactionType = "entryPoint";
      name = interaction.commandName;
      targetInteraction = interactions.entryPoints.get(name) || null;
    } else if (interaction.isAutocomplete()) {
      interactionType = "autocomplete";
      name = interaction.commandName;
      targetInteraction = interactions.autocompletes.get(name) || null;
    } else if (interaction.isButton()) {
      interactionType = "button";
      const decodeResult = decodeCustomId(interaction.customId);
      if (decodeResult.isOk()) {
        customIdData = decodeResult.value;
        targetInteraction =
          interactions.buttons.get(customIdData.prefix) || null;
      } else flogger.error(decodeResult.error);
    } else if (interaction.isModalSubmit()) {
      interactionType = "modal";
      const decodeResult = decodeCustomId(interaction.customId);
      if (decodeResult.isOk()) {
        customIdData = decodeResult.value;
        targetInteraction =
          interactions.modals.get(customIdData.prefix) || null;
      } else flogger.error(decodeResult.error);
    } else if (interaction.isAnySelectMenu()) {
      interactionType = "selectmenu";
      const decodeResult = decodeCustomId(interaction.customId);
      if (decodeResult.isOk()) {
        customIdData = decodeResult.value;
        targetInteraction =
          interactions.selectMenus.get(customIdData.prefix) || null;
      } else flogger.error(decodeResult.error);
    }

    const interactionLogger =
      name != null
        ? flogger.child({ interactionType, commandName: name })
        : flogger.child({ interactionType, customIdData });

    if (targetInteraction == null) {
      interactionLogger.error(`Interaction not found.`);
      return;
    }

    let discordLocale = interaction.locale;
    if (targetInteraction.localeSource === "guild" && interaction.inGuild())
      discordLocale = interaction.guildLocale;

    await localeStorage.run(
      discordLocale,
      async () =>
        // @ts-expect-error
        await targetInteraction.execute(interaction).match(
          () => {},
          async (err: unknown) => {
            interactionLogger.error(err);
            // NOTE: Maybe add a webhook here
          },
        ),
    );
  });
}) satisfies DiscordBotModule;
