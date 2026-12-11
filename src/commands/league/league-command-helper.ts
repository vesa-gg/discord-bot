import { CustomInteraction } from "../interaction";

export class LeagueCommandHelper {
  /**
   * Core's errors are written for any consumer. Adds the Discord way to fix
   * an overstat mismatch, which only makes sense in the bot.
   */
  static WITH_DISCORD_HINT(e: unknown): string {
    if (
      e instanceof Error &&
      e.message.includes("does not match the overstat already linked")
    ) {
      return `${e}. Only the player or an admin can change a linked overstat, with the /link-overstat command`;
    }
    return `${e}`;
  }

  /**
   * Reports a failed league command privately. The command has already
   * deferred (a public "thinking" message), so that is removed and the
   * reason sent as a follow-up only the user can see.
   */
  static async REPLY_PRIVATELY(
    interaction: CustomInteraction,
    message: string,
  ): Promise<void> {
    try {
      await interaction.deleteReply();
    } catch (e) {
      console.error("Could not delete deferred reply", e);
    }
    await interaction.followUp({ content: message, ephemeral: true });
  }
}
