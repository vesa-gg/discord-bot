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

  /**
   * Posts a request that core has already saved. A Discord failure here must
   * not read as "not made", or the team sends the request again.
   * Only the approval role can be pinged, not one typed in the team name.
   */
  static async POST_SAVED_REQUEST(
    interaction: CustomInteraction,
    request: { type: string; teamName: string },
    post: string,
    approvalRoleId: string | null | undefined,
    noOverstat?: { post: string; privateMessage: string },
  ): Promise<void> {
    try {
      await interaction.followUp({
        content: post,
        allowedMentions: {
          parse: ["users"],
          roles: approvalRoleId ? [approvalRoleId] : [],
        },
      });
    } catch (e) {
      console.error(`Could not post saved ${request.type}`, e);
      await this.REPLY_PRIVATELY(
        interaction,
        `Problem posting your ${request.type} for __${request.teamName}__ to Discord. It was saved, so please don't resubmit it. Ping an admin with this error message so they can review it\n${e}`,
      );
    }
    if (!noOverstat) {
      return;
    }
    try {
      await interaction.followUp(noOverstat.post);
    } catch (e) {
      console.error("Could not post no-overstat instructions", e);
      // Not REPLY_PRIVATELY: the first follow-up takes the place of the
      // deferred reply, so deleting that would delete the public post.
      await interaction.followUp({
        content: noOverstat.privateMessage,
        ephemeral: true,
      });
    }
  }
}
