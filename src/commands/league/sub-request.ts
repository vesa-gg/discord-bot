import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import {
  VesaDivision,
  LeagueService,
  LeaguePlayer,
  OverstatService,
  StaticValueService,
  omitKey,
} from "@vesa-gg/core";
import { LeagueCommandHelper } from "./league-command-helper";
import { AlertService } from "../../services/alert";

export class LeagueSubRequestCommand extends MemberCommand {
  inputNames = {
    teamName: "team-name",
    teamDivision: "team-division",
    weekNumber: "week-number",

    playerOutInputNames: {
      user: "player-out",
      overstatLink: "player-out-overstat-link",
    },

    playerInInputNames: {
      user: "player-in",
      overstatLink: "player-in-overstat-link",
      division: "player-in-division",
    },
    additionalComments: "additional-comments",
  };

  constructor(
    alertService: AlertService,
    private leagueService: LeagueService,
    private overstatService: OverstatService,
    private staticValueService: StaticValueService,
  ) {
    super(alertService, "sub-request", "Request a sub");
    this.addStringInput(this.inputNames.teamName, "Team name", {
      isRequired: true,
      minLength: 1,
      maxLength: 25,
    });

    this.addChoiceInput(
      this.inputNames.teamDivision,
      `Which division or placement lobby is your team playing in`,
      VesaSubRequestDivision,
      true,
    );

    this.addChoiceInput(
      this.inputNames.weekNumber,
      `Which week`,
      WeekNumbers,
      true,
    );

    this.addUserInput(
      this.inputNames.playerOutInputNames.user,
      "@player subbing out",
      true,
    );
    this.addUserInput(
      this.inputNames.playerInInputNames.user,
      "@player subbing in",
      true,
    );

    this.addStringInput(
      this.inputNames.playerInInputNames.overstatLink,
      `Overstat link of the player subbing in. Write "None" if they do not have one`,
      {
        isRequired: true,
      },
    );

    this.addChoiceInput(
      this.inputNames.playerInInputNames.division,
      "Sub's current VESA league division",
      VesaDivision,
      true,
    );

    this.addStringInput(
      this.inputNames.playerOutInputNames.overstatLink,
      `Overstat link of the player subbing out. Only needed if not already linked`,
    );

    this.addStringInput(
      this.inputNames.additionalComments,
      `Any additional details about this sub, or comments? (how many games, subbed previously? etc.)`,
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
    const weekNumber = interaction.options.getChoice(
      this.inputNames.weekNumber,
      WeekNumbers,
      true,
    );
    const playerInDivision = interaction.options.getChoice(
      this.inputNames.playerInInputNames.division,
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

    const playerOutInput: LeaguePlayer = {
      name: playerOut.displayName,
      discordId: playerOut.id,
      overstatLink:
        interaction.options.getString(
          this.inputNames.playerOutInputNames.overstatLink,
        ) ?? undefined,
    };
    const playerInInput: LeaguePlayer = {
      name: playerIn.displayName,
      discordId: playerIn.id,
      overstatLink: interaction.options.getString(
        this.inputNames.playerInInputNames.overstatLink,
        true,
      ),
    };

    await interaction.deferReply();

    const subApprovalRoleId =
      await this.staticValueService.getSubApprovalRoleId();
    const roleMention = subApprovalRoleId ? `\n<@&${subApprovalRoleId}>` : "";
    const overstatText = (link?: string) =>
      link && link.toLowerCase() !== "none" ? ` [Overstat](<${link}>)` : "";

    // Placement-week subs are handled by admins directly and aren't written
    // to the sheet, so the league rules don't apply. The overstat links are
    // still checked (valid, and matching any stored link), and a first link
    // given for a player is saved.
    if (weekNumber <= WeekNumbers.PlacementDay4) {
      let resolvedOut: LeaguePlayer;
      let resolvedIn: LeaguePlayer;
      try {
        [resolvedOut, resolvedIn] =
          await this.overstatService.resolvePlayerOverstatLinks([
            playerOutInput,
            playerInInput,
          ]);
      } catch (e) {
        await LeagueCommandHelper.REPLY_PRIVATELY(
          interaction,
          `Sub request not made. ${LeagueCommandHelper.WITH_DISCORD_HINT(e)}`,
        );
        return;
      }
      const discordReplyMessage = `Sub requested for __${teamName}__ (${VesaDivision[teamDivision]})\nSubbing out <@${playerOut.id}>${overstatText(resolvedOut.overstatLink)}\nSubbing in <@${playerIn.id}>${overstatText(resolvedIn.overstatLink)}\nRequested week: ${WeekNumbers[weekNumber]}${roleMention}`;
      await interaction.followUp(discordReplyMessage);
      return;
    }

    try {
      const subResult = await this.leagueService.subRequest(
        VesaDivision[teamDivision],
        teamName,
        WeekNumbers[weekNumber],
        playerOutInput,
        playerInInput,
        VesaDivision[playerInDivision],
        requestedByMember,
        additionalComments,
      );
      const playerOutOverstatText = overstatText(
        subResult.playerOut.overstatLink,
      );
      const playerInOverstatText = overstatText(
        subResult.playerIn.overstatLink,
      );
      if (subResult.rowNumber === null && subResult.sheetUrl !== null) {
        await interaction.followUp(
          `Problem parsing google sheets response, please check sheet to see if your sub request went through before resubmitting\n<${subResult.sheetUrl}>`,
        );
      } else {
        const sheetInfo = subResult.sheetUrl
          ? `\n[Sheet row #${subResult.rowNumber}](<${subResult.sheetUrl}>)\nNavigate to the "${subResult.tabName}" tab at the bottom of the sheet`
          : "";
        const discordReplyMessage = `Sub requested for __${teamName}__ (${VesaDivision[teamDivision]})\nSubbing out <@${playerOut.id}>${playerOutOverstatText}\nSubbing in <@${playerIn.id}>${playerInOverstatText}\nRequested week: ${WeekNumbers[weekNumber]}${sheetInfo}${roleMention}`;
        await interaction.followUp(discordReplyMessage);
      }
      if (!subResult.playerIn.overstatLink) {
        await interaction.followUp(
          `<@${requestedByMember.id}> No overstat provided for the player subbing in, please reply to this message with screenshots of the entire screen showing their ranked stats from the last two seasons in this channel.`,
        );
      }
    } catch (e) {
      await LeagueCommandHelper.REPLY_PRIVATELY(
        interaction,
        `Sub request not made. ${LeagueCommandHelper.WITH_DISCORD_HINT(e)}`,
      );
    }
  }
}

enum WeekNumbers {
  PlacementDay1,
  PlacementDay2,
  PlacementDay3,
  PlacementDay4,
  Week1,
  Week2,
  Week3,
  Week4,
  Week5,
  Week6,
  MatchPoint,
}

const VesaSubRequestDivision = omitKey(VesaDivision, "None");
