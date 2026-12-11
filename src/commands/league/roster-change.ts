import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import {
  VesaDivision,
  LeagueService,
  StaticValueService,
  omitKey,
} from "@vesa-gg/core";
import { LeagueCommandHelper } from "./league-command-helper";
import { AlertService } from "../../services/alert";

export class RosterChangeCommand extends MemberCommand {
  inputNames = {
    teamName: "team-name",
    teamDivision: "team-division",

    playerOutInputNames: {
      user: "player-out",
      overstatLink: "player-out-overstat-link",
    },

    playerInInputNames: {
      user: "player-in",
      overstatLink: "player-in-overstat-link",
    },
    additionalComments: "additional-comments",
  };

  constructor(
    alertService: AlertService,
    private leagueService: LeagueService,
    private staticValueService: StaticValueService,
  ) {
    super(alertService, "roster-change", "Request a roster change");
    this.addStringInput(this.inputNames.teamName, "Team name", {
      isRequired: true,
      minLength: 1,
      maxLength: 25,
    });

    this.addChoiceInput(
      this.inputNames.teamDivision,
      `Which division or placement lobby is your team playing in`,
      VesaRosterChangeDivision,
      true,
    );

    this.addUserInput(
      this.inputNames.playerOutInputNames.user,
      "@player being removed",
      true,
    );
    this.addUserInput(
      this.inputNames.playerInInputNames.user,
      "@player being added",
      true,
    );

    this.addStringInput(
      this.inputNames.playerInInputNames.overstatLink,
      `Overstat link of the player being added. Write "None" if they do not have one`,
      {
        isRequired: true,
      },
    );

    this.addStringInput(
      this.inputNames.playerOutInputNames.overstatLink,
      `Overstat link of the player being removed. Only needed if not already linked`,
    );

    this.addStringInput(
      this.inputNames.additionalComments,
      `Any additional details or comments?`,
    );
  }

  async run(interaction: CustomInteraction) {
    const teamName = interaction.options.getString(
      this.inputNames.teamName,
      true,
    );
    const teamDivision = interaction.options.getChoice(
      this.inputNames.teamDivision,
      VesaDivision,
      true,
    );
    const requestedByMember = interaction.member;
    const playerOut = interaction.options.getUser(
      this.inputNames.playerOutInputNames.user,
      true,
    );
    const playerIn = interaction.options.getUser(
      this.inputNames.playerInInputNames.user,
      true,
    );
    const additionalComments =
      interaction.options.getString(this.inputNames.additionalComments) ?? "";

    await interaction.deferReply();

    try {
      const rosterResult = await this.leagueService.rosterChange(
        VesaDivision[teamDivision],
        teamName,
        {
          name: playerOut.displayName,
          discordId: playerOut.id,
          overstatLink:
            interaction.options.getString(
              this.inputNames.playerOutInputNames.overstatLink,
            ) ?? undefined,
        },
        {
          name: playerIn.displayName,
          discordId: playerIn.id,
          overstatLink: interaction.options.getString(
            this.inputNames.playerInInputNames.overstatLink,
            true,
          ),
        },
        requestedByMember,
        additionalComments,
      );
      const playerOutOverstat = rosterResult.playerOut.overstatLink;
      const playerInOverstat = rosterResult.playerIn.overstatLink;
      if (rosterResult.rowNumber === null && rosterResult.sheetUrl !== null) {
        await interaction.followUp(
          `Problem parsing google sheets response, please check sheet to see if your roster change went through before resubmitting\n<${rosterResult.sheetUrl}>`,
        );
      } else {
        const subApprovalRoleId =
          await this.staticValueService.getSubApprovalRoleId();
        const roleMention = subApprovalRoleId
          ? `\n<@&${subApprovalRoleId}>`
          : "";
        const playerOutOverstatText = playerOutOverstat
          ? ` [Overstat](<${playerOutOverstat}>)`
          : "";
        const playerInOverstatText = playerInOverstat
          ? ` [Overstat](<${playerInOverstat}>)`
          : "";
        const sheetInfo = rosterResult.sheetUrl
          ? `\n[Sheet row #${rosterResult.rowNumber}](<${rosterResult.sheetUrl}>)\nNavigate to the "${rosterResult.tabName}" tab at the bottom of the sheet`
          : "";
        const discordReplyMessage = `Roster change requested for __${teamName}__ (${VesaDivision[teamDivision]})\nRemoving <@${playerOut.id}>${playerOutOverstatText}\nAdding <@${playerIn.id}>${playerInOverstatText}${sheetInfo}${roleMention}`;
        await interaction.followUp(discordReplyMessage);
      }
      if (!playerInOverstat) {
        await interaction.followUp(
          `<@${requestedByMember.id}> No overstat provided for the player being added, create a ticket to finalize this change https://discord.com/channels/1292412338749837383/1354736726748172429. You'll need to provide screenshots of the entire screen showing their ranked stats from the last two seasons in the ticket.`,
        );
      }
    } catch (e) {
      await LeagueCommandHelper.REPLY_PRIVATELY(
        interaction,
        `Roster change not made. ${LeagueCommandHelper.WITH_DISCORD_HINT(e)}`,
      );
    }
  }
}

const VesaRosterChangeDivision = omitKey(VesaDivision, "None");
