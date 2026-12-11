import { User } from "discord.js";
import { OverstatService } from "@vesa-gg/core";

export class LeagueCommandHelper {
  /**
   * Settles one player's overstat link through core so the command can show
   * it in its reply. "None" (or no input) gives the player's stored link, or
   * undefined when they have none. A real link must be valid and match any
   * stored link; if none is stored it is saved. Throws if the link is invalid
   * or conflicts with the stored one.
   */
  static async VALIDATE_OVERSTAT_LINK(
    user: User,
    overstatLink: string,
    overstatService: OverstatService,
  ): Promise<string | undefined> {
    try {
      const [resolved] = await overstatService.resolvePlayerOverstatLinks([
        { name: user.displayName, discordId: user.id, overstatLink },
      ]);
      return resolved?.overstatLink;
    } catch (e) {
      // Core's message is consumer-neutral; add the Discord way to fix it.
      if (
        e instanceof Error &&
        e.message.includes("does not match the overstat already linked")
      ) {
        throw Error(
          `${e.message}. Only the player or an admin can change a linked overstat, with the /link-overstat command`,
        );
      }
      throw e;
    }
  }
}
