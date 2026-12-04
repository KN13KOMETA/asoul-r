// SPDX-FileCopyrightText: 2026 KN13KOMETA <kn13kometa@gmail.com>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Locale, SlashCommandBuilder } from "discord.js";
import { ResultAsync } from "resultar";
import {
  type DiscordInteraction,
  DiscordInteractionError,
  DiscordInteractionType,
} from "@/discord/interaction.js";
import { getSplitTime, SplitTimeTop } from "@/format/time.js";
import { m } from "@/paraglide/messages.js";
import { getLocale } from "@/paraglide/runtime.js";

export default {
  type: DiscordInteractionType.Command,
  localeSource: "guild",
  data: new SlashCommandBuilder()
    .setName("uptime")
    .setDescription(
      m["commands.uptime.description"]({
        locale: "en",
      }),
    )
    .setDescriptionLocalizations({
      [Locale.Russian]: m["commands.uptime.description"]({ locale: "ru" }),
    }),
  execute: (interaction) =>
    ResultAsync.fromPromise(
      interaction.reply(
        m["commands.uptime.current"]({
          uptime: new Intl.DurationFormat(getLocale(), {
            style: "short",
          }).format(
            getSplitTime(
              SplitTimeTop.Days,
              Math.floor(process.uptime() * 1000),
            ),
          ),
        }) + "\nsuper sus amongus",
      ),
      (err) =>
        new DiscordInteractionError({ reason: "Failed to reply.", cause: err }),
    ).map(() => null),
} satisfies DiscordInteraction;
