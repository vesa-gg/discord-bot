import { GatewayIntentBits } from "discord.js";
import { ExtendedClient } from "./ExtendedClient";

export const client = new ExtendedClient({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMembers,
  ],
  // Posts repeat text members typed, like team names, so roles and @everyone
  // only ping when a message allows it itself.
  allowedMentions: { parse: ["users"] },
});
