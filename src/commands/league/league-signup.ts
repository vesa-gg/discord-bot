import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import {
  LeagueService,
  PlayerRank,
  Platform,
  SheetsPlayer,
  VesaDivision,
} from "@vesa-gg/core";
import { AlertService } from "../../services/alert";
import { LeagueCommandHelper } from "./league-command-helper";

export class LeagueSignupCommand extends MemberCommand {
  inputNames = {
    teamName: "team-name",
    compExperience: "comp-experience",
    daysUnableToPlay: "days-unable-to-play",

    player1inputNames: {
      user: "player1",
      rank: "player1-rank",
      lastSeasonDivision: "player1-previous-vesa-division",
      overstatLink: "player1-overstat-link",
      platform: "player1-platform",
    },

    player2inputNames: {
      user: "player2",
      rank: "player2-rank",
      lastSeasonDivision: "player2-previous-vesa-division",
      overstatLink: "player2-overstat-link",
      platform: "player2-platform",
    },

    player3inputNames: {
      user: "player3",
      rank: "player3-rank",
      lastSeasonDivision: "player3-previous-vesa-division",
      overstatLink: "player3-overstat-link",
      platform: "player3-platform",
    },
    comments: "additional-comments",
  };

  constructor(
    alertService: AlertService,
    private leagueService: LeagueService,
  ) {
    super(alertService, "league-signup", "Signup for the league");
    this.addStringInput(this.inputNames.teamName, "Team name", {
      isRequired: true,
      minLength: 1,
      maxLength: 25,
    });

    this.addStringInput(
      this.inputNames.compExperience,
      `State scrim frequency/experience & main servers for your team? Ex: "~2 days per wk, for 2 yrs, EEC"`,
      { isRequired: true },
    );

    this.addUserInput(
      this.inputNames.player1inputNames.user,
      "@player1 (Captain)",
      true,
    );
    this.addUserInput(this.inputNames.player2inputNames.user, "@player2", true);
    this.addUserInput(this.inputNames.player3inputNames.user, "@player3", true);

    this.addChoiceInput(
      this.inputNames.player1inputNames.rank,
      "Player 1 last apex seasons peak rank",
      PlayerRank,
      true,
    );
    this.addChoiceInput(
      this.inputNames.player2inputNames.rank,
      "Player 2 last apex seasons peak rank",
      PlayerRank,
      true,
    );
    this.addChoiceInput(
      this.inputNames.player3inputNames.rank,
      "Player 3 last apex seasons peak rank",
      PlayerRank,
      true,
    );

    this.addChoiceInput(
      this.inputNames.player1inputNames.platform,
      "Player 1 platform",
      Platform,
      true,
    );
    this.addChoiceInput(
      this.inputNames.player2inputNames.platform,
      "Player 2 platform",
      Platform,
      true,
    );
    this.addChoiceInput(
      this.inputNames.player3inputNames.platform,
      "Player 3 platform",
      Platform,
      true,
    );

    this.addStringInput(
      this.inputNames.player1inputNames.overstatLink,
      `Player 1 overstat link. Write "None" if they do not have one`,
      {
        isRequired: true,
      },
    );
    this.addStringInput(
      this.inputNames.player2inputNames.overstatLink,
      `Player 2 overstat link. Write "None" if they do not have one`,
      {
        isRequired: true,
      },
    );
    this.addStringInput(
      this.inputNames.player3inputNames.overstatLink,
      `Player 3 overstat link. Write "None" if they do not have one`,
      {
        isRequired: true,
      },
    );

    this.addChoiceInput(
      this.inputNames.player1inputNames.lastSeasonDivision,
      "Player 1 most recent VESA season division",
      VesaDivision,
      true,
    );
    this.addChoiceInput(
      this.inputNames.player2inputNames.lastSeasonDivision,
      "Player 2 most recent VESA season division",
      VesaDivision,
      true,
    );
    this.addChoiceInput(
      this.inputNames.player3inputNames.lastSeasonDivision,
      "Player 3 most recent VESA season division",
      VesaDivision,
      true,
    );

    this.addStringInput(
      this.inputNames.daysUnableToPlay,
      "Days your team is unable to play due to scheduling conflicts for one or more of your players",
    );

    this.addStringInput(
      this.inputNames.comments,
      "Anything else you'd like to add that could help us sort or prioritize your team",
    );
  }

  async run(interaction: CustomInteraction) {
    const teamName = interaction.options.getString(
      this.inputNames.teamName,
      true,
    );
    const teamNoDays = interaction.options.getString(
      this.inputNames.daysUnableToPlay,
    );
    const compExperience = interaction.options.getString(
      this.inputNames.compExperience,
      true,
    );
    const additionalComments = interaction.options.getString(
      this.inputNames.comments,
    );
    const signupPlayer = interaction.member;
    const player1 = this.getPlayerInputs(
      this.inputNames.player1inputNames,
      interaction,
    );
    const player2 = this.getPlayerInputs(
      this.inputNames.player2inputNames,
      interaction,
    );
    const player3 = this.getPlayerInputs(
      this.inputNames.player3inputNames,
      interaction,
    );

    // TODO add in logic to followup with user asking for overstat id if none provided

    await interaction.deferReply();

    try {
      const signupResult = await this.leagueService.signup(
        teamName,
        teamNoDays ?? "Open schedule",
        compExperience,
        player1,
        player2,
        player3,
        additionalComments ?? "",
        signupPlayer,
      );
      if (!signupResult) {
        await interaction.followUp(
          "Problem parsing google sheets response, please check sheet to see if your signup went through before resubmitting",
        );
        return;
      }
      const signupString = this.formatTeam({
        teamName,
        players: signupResult.players,
        signupPlayer: {
          discordId: signupPlayer.id,
        },
      });

      let additionalInfo = "";
      if (signupResult.timing === "season_started") {
        additionalInfo =
          "\nThe season is already ongoing, the team will be placed on the waitlist to fill in for teams that drop out.";
      } else if (signupResult.timing === "after_prio_window") {
        additionalInfo = "\nSignup occurred after the priority window ended.";
      }

      await interaction.followUp(
        `${signupString}\nSignup #${signupResult.rowNumber}. Your priority based on returning players will be determined by admins manually${additionalInfo}`,
      );
    } catch (e) {
      await LeagueCommandHelper.REPLY_PRIVATELY(
        interaction,
        `Team not signed up. ${LeagueCommandHelper.WITH_DISCORD_HINT(e)}`,
      );
    }
  }

  getPlayerInputs(
    playerNumberInputs: {
      user: string;
      rank: string;
      overstatLink: string;
      lastSeasonDivision: string;
      platform: string;
    },
    interaction: CustomInteraction,
  ): SheetsPlayer {
    const user = interaction.options.getUser(playerNumberInputs.user, true);
    const overstatLink = interaction.options.getString(
      playerNumberInputs.overstatLink,
      true,
    );
    return {
      elo: undefined,
      platform: interaction.options.getChoice(
        playerNumberInputs.platform,
        Platform,
        true,
      ),
      name: user.displayName,
      discordId: user.id,
      rank: interaction.options.getChoice(
        playerNumberInputs.rank,
        PlayerRank,
        true,
      ),
      overstatLink,
      previous_season_vesa_division: interaction.options.getChoice(
        playerNumberInputs.lastSeasonDivision,
        VesaDivision,
        true,
      ),
    };
  }
}
