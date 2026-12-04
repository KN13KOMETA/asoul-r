// SPDX-FileCopyrightText: 2026 KN13KOMETA <kn13kometa@gmail.com>
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import {
  type AnySelectMenuInteraction,
  type AutocompleteInteraction,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  Collection,
  type ContextMenuCommandBuilder,
  type ContextMenuCommandInteraction,
  type ModalSubmitInteraction,
  type PrimaryEntryPointCommandData,
  type PrimaryEntryPointCommandInteraction,
  type SlashCommandBuilder,
} from "discord.js";
import {
  createTaggedError,
  errAsync,
  ok,
  type Result,
  ResultAsync,
  ResultTask,
} from "resultar";

export const interactionsDir = path.join(import.meta.dirname, "interactions");

export class DiscordInteractionError extends createTaggedError({
  name: "DiscordInteractionError",
  message: "Discord Interaction Error: $reason",
}) {}

export enum DiscordInteractionType {
  Command,
  ContextMenu,
  EntryPoint,

  Autocomplete,
  Button,
  Modal,
  SelectMenu,
}

export interface DiscordCommandInteractionData {
  name: string;
}
export interface DiscordCustomInteractionData {
  customIdPrefix: string;
}

export interface CustomIdData {
  prefix: string;
  args: string[];
}

export const encodeCustomId = (customIdData: CustomIdData): string => {
  customIdData.args.unshift(customIdData.prefix);
  return customIdData.args.map((arg) => encodeURI(arg)).join(" ");
};

export const decodeCustomId = (
  customId: string,
): Result<CustomIdData, DiscordInteractionError> => {
  const args = customId.split(/ /g).map((arg) => decodeURI(arg));
  const prefix = args.shift();
  if (prefix == null)
    return DiscordInteractionError.err({
      reason: `Failed to parse CustomIdData, prefix not found in ${customId}`,
    });

  return ok({ prefix, args });
};

export interface DiscordBaseInteraction<InteractionType> {
  localeSource: "user" | "guild";
  type: DiscordInteractionType;
  data: unknown;
  execute: (
    interaction: InteractionType,
  ) => ResultAsync<null, DiscordInteractionError>;
}

export interface DiscordCommandInteraction
  extends DiscordBaseInteraction<ChatInputCommandInteraction> {
  type: DiscordInteractionType.Command;
  data: SlashCommandBuilder;
}
export interface DiscordContextMenuInteraction
  extends DiscordBaseInteraction<ContextMenuCommandInteraction> {
  type: DiscordInteractionType.ContextMenu;
  data: ContextMenuCommandBuilder;
}
export interface DiscordEntryPointInteraction
  extends DiscordBaseInteraction<PrimaryEntryPointCommandInteraction> {
  type: DiscordInteractionType.EntryPoint;
  data: PrimaryEntryPointCommandData;
}
export interface DiscordAutocompleteInteraction
  extends DiscordBaseInteraction<AutocompleteInteraction> {
  type: DiscordInteractionType.Autocomplete;
  data: DiscordCommandInteractionData;
}
export interface DiscordButtonInteraction
  extends DiscordBaseInteraction<ButtonInteraction> {
  type: DiscordInteractionType.Button;
  data: DiscordCustomInteractionData;
}
export interface DiscordSelectMenuInteraction
  extends DiscordBaseInteraction<AnySelectMenuInteraction> {
  type: DiscordInteractionType.SelectMenu;
  data: DiscordCustomInteractionData;
}

export interface DiscordModalInteraction
  extends DiscordBaseInteraction<ModalSubmitInteraction> {
  type: DiscordInteractionType.Modal;
  data: DiscordCustomInteractionData;
}

export type DiscordInteraction =
  | DiscordCommandInteraction
  | DiscordContextMenuInteraction
  | DiscordEntryPointInteraction
  | DiscordAutocompleteInteraction
  | DiscordButtonInteraction
  | DiscordSelectMenuInteraction
  | DiscordModalInteraction;

export type DiscordCommandInteractionCollection = Collection<
  string,
  DiscordCommandInteraction
>;
export type DiscordContextMenuInteractionCollection = Collection<
  string,
  DiscordContextMenuInteraction
>;
export type DiscordEntryPointInteractionCollection = Collection<
  string,
  DiscordEntryPointInteraction
>;
export type DiscordAutocompleteInteractionCollection = Collection<
  string,
  DiscordAutocompleteInteraction
>;
export type DiscordButtonInteractionCollection = Collection<
  string,
  DiscordButtonInteraction
>;
export type DiscordSelectMenuInteractionCollection = Collection<
  string,
  DiscordSelectMenuInteraction
>;
export type DiscordModalInteractionCollection = Collection<
  string,
  DiscordModalInteraction
>;

export type DiscordInteractionCollection =
  | DiscordCommandInteractionCollection
  | DiscordContextMenuInteractionCollection
  | DiscordEntryPointInteractionCollection
  | DiscordAutocompleteInteractionCollection
  | DiscordButtonInteractionCollection
  | DiscordSelectMenuInteractionCollection
  | DiscordModalInteractionCollection;

export interface DiscordInteractions {
  commands: DiscordCommandInteractionCollection;
  contextMenus: DiscordContextMenuInteractionCollection;
  entryPoints: DiscordEntryPointInteractionCollection;
  autocompletes: DiscordAutocompleteInteractionCollection;
  buttons: DiscordButtonInteractionCollection;
  selectMenus: DiscordSelectMenuInteractionCollection;
  modals: DiscordModalInteractionCollection;
}

export const discordLoadInteraction = (
  interactionsDir: string,
  recursive = false,
): ResultAsync<DiscordInteractionCollection, DiscordInteractionError> => {
  if (
    !existsSync(interactionsDir) ||
    !statSync(interactionsDir).isDirectory()
  ) {
    return errAsync(
      new DiscordInteractionError({
        reason: "path does not exists or not a directory",
        cause: interactionsDir,
      }),
    );
  }

  const tasks = readdirSync(interactionsDir, { recursive, encoding: "utf8" })
    .filter((filename) => filename.endsWith(".ts") || filename.endsWith(".js"))
    .map((filename) =>
      ResultTask.fromResultAsync(() =>
        ResultAsync.fromPromise<unknown, DiscordInteractionError>(
          import(path.join(interactionsDir, filename)),
          (err) =>
            new DiscordInteractionError({
              reason: `failed to load module "${filename}".`,
              cause: err,
            }),
        ).andThen((module) => {
          if (
            !(
              typeof module === "object" &&
              module !== null &&
              "default" in module &&
              typeof module.default === "object" &&
              module.default !== null
            )
          ) {
            return DiscordInteractionError.err({
              reason: `module "${filename}" must export default object`,
            });
          }

          if (
            !(
              "type" in module.default &&
              typeof module.default.type === "number"
            )
          ) {
            return DiscordInteractionError.err({
              reason: `module "${filename}" doesn't have field "type"`,
            });
          }
          switch (module.default.type as DiscordInteractionType) {
            case DiscordInteractionType.Command:
              break;
            case DiscordInteractionType.ContextMenu:
              break;
            case DiscordInteractionType.EntryPoint:
              break;
            case DiscordInteractionType.Autocomplete:
              break;
            case DiscordInteractionType.Button:
              break;
            case DiscordInteractionType.Modal:
              break;
            case DiscordInteractionType.SelectMenu:
              break;
            default: {
              return DiscordInteractionError.err({
                reason: `module "${filename}" field "type" is not valid`,
              });
            }
          }

          return ok(module.default as DiscordInteraction);
        }),
      ),
    );

  return ResultAsync.fromSafePromise(
    ResultTask.runPromise(ResultTask.all(tasks)),
  ).map((interactions) =>
    interactions.reduce((c, interaction) => {
      let name = "";

      switch (interaction.type) {
        case DiscordInteractionType.Command:
        case DiscordInteractionType.ContextMenu:
        case DiscordInteractionType.EntryPoint:
        case DiscordInteractionType.Autocomplete: {
          name = interaction.data.name;
          break;
        }
        case DiscordInteractionType.Button:
        case DiscordInteractionType.Modal:
        case DiscordInteractionType.SelectMenu: {
          name = interaction.data.customIdPrefix;
          break;
        }
      }

      // @ts-expect-error
      c.set(name, interaction);

      return c;
    }, new Collection() as DiscordInteractionCollection),
  );
};

export const discordLoadInteractions = (
  interactionsDir: string,
  recursive = false,
): ResultAsync<DiscordInteractions, DiscordInteractionError> => {
  const tasks = [
    "commands",
    "contextMenus",
    "entryPoints",
    "autocompletes",
    "buttons",
    "selectMenus",
    "modals",
  ].map((targetInteraction) =>
    ResultTask.fromResultAsync(() =>
      discordLoadInteraction(
        path.join(interactionsDir, targetInteraction),
        recursive,
      ),
    ).map((interactions) => ({
      name: targetInteraction,
      interactions,
    })),
  );

  return ResultAsync.fromSafePromise(
    ResultTask.runPromise(ResultTask.all(tasks)),
  ).map((interactions) =>
    interactions.reduce(
      (interactions, collection) => {
        interactions[collection.name] = collection.interactions;

        return interactions;
      },
      {} as Record<string, DiscordInteractionCollection>,
    ),
  ) as unknown as ResultAsync<DiscordInteractions, never>;
};
