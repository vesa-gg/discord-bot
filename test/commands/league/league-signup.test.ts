import { GuildMember, User } from "discord.js";
import { CustomInteraction } from "../../../src/commands/interaction";
import { LeagueSignupCommand } from "../../../src/commands/league/league-signup";
import {
  getPlayerOverstatUrl,
  LeagueService,
  LeagueSignupResult,
  Platform,
  PlayerRank,
  SheetsPlayer,
  VesaDivision,
} from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";

// Core owns the league rules and overstat links; these tests mock core and
// only check what the bot sends it and how the bot replies.
describe("Sign up", () => {
  const signupMember = {
    displayName: "Signup User",
    id: "player1id",
  } as GuildMember;
  const users = [1, 2, 3].map(
    (n) => ({ displayName: `Player ${n}`, id: `player${n}id` }) as User,
  );
  const overstats = [getPlayerOverstatUrl("1"), getPlayerOverstatUrl("2")];
  const ranks = [PlayerRank.Bronze, PlayerRank.Silver, PlayerRank.Gold];
  const divisions = [
    VesaDivision.Division1,
    VesaDivision.Division2,
    VesaDivision.None,
  ];
  const platforms = [Platform.pc, Platform.playstation, Platform.xbox];
  // Player 3 has no link, so the captain writes "None"
  const overstatInputs = [overstats[0], overstats[1], "None"];

  const mockLeagueService = provideMagickalMock(LeagueService);
  const command = new LeagueSignupCommand(
    provideMagickalMock(AlertService),
    mockLeagueService,
  );
  const names = command.inputNames;
  const playerNames = [
    names.player1inputNames,
    names.player2inputNames,
    names.player3inputNames,
  ];

  const sheetsPlayer = (i: number, overstatLink?: string): SheetsPlayer => ({
    elo: undefined,
    platform: platforms[i],
    name: users[i].displayName,
    discordId: users[i].id,
    rank: ranks[i],
    overstatLink,
    previous_season_vesa_division: divisions[i],
  });
  // The players as core wrote them: player 3 has a link stored even though
  // the captain wrote "None".
  const storedLink = getPlayerOverstatUrl("999");
  const written: LeagueSignupResult["players"] = [
    sheetsPlayer(0, overstats[0]),
    sheetsPlayer(1, overstats[1]),
    sheetsPlayer(2, storedLink),
  ];

  let interaction: CustomInteraction;
  let signupSpy: jest.SpiedFunction<LeagueService["signup"]>;

  const result = (
    timing: LeagueSignupResult["timing"],
    rowNumber: number | null = 0,
  ): LeagueSignupResult => ({
    rowNumber,
    seasonInfo: { signupPrioEndDate: "", startDate: "" },
    timing,
    players: written,
  });

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    const strings: Record<string, string> = {
      [names.teamName]: "team name",
      [names.daysUnableToPlay]: "Mondays",
      [names.comments]: "Additional comments provided by the user",
      [names.compExperience]: "2 days a week, 2 years, EEC",
    };
    const choices: Record<string, number> = {};
    playerNames.forEach((p, i) => {
      strings[p.overstatLink] = overstatInputs[i];
      choices[p.rank] = ranks[i];
      choices[p.lastSeasonDivision] = divisions[i];
      choices[p.platform] = platforms[i];
    });
    interaction = {
      invisibleReply: jest.fn(),
      deferReply: jest.fn(),
      deleteReply: jest.fn(),
      followUp: jest.fn(),
      options: {
        getUser: (key: string) =>
          users[playerNames.findIndex((p) => p.user === key)] ?? null,
        getString: (key: string) => strings[key] ?? null,
        getChoice: (key: string) => choices[key] ?? null,
      },
      member: signupMember,
    } as unknown as CustomInteraction;

    signupSpy = jest
      .spyOn(mockLeagueService, "signup")
      .mockResolvedValue(result("on_time"));
  });

  const signedUp = `__team name__\nSigned up by: <@player1id>.\nPlayers: <@player1id>, <@player2id>, <@player3id>.\nSignup #0. Your priority based on returning players will be determined by admins manually`;

  it("Should send the raw inputs and the signer to core", async () => {
    await command.run(interaction);
    expect(signupSpy).toHaveBeenCalledWith(
      "team name",
      "Mondays",
      "2 days a week, 2 years, EEC",
      sheetsPlayer(0, overstats[0]),
      sheetsPlayer(1, overstats[1]),
      sheetsPlayer(2, "None"),
      "Additional comments provided by the user",
      signupMember,
    );
    expect(interaction.followUp).toHaveBeenCalledWith(signedUp);
  });

  it("Should warn when the sheet response can't be parsed", async () => {
    signupSpy.mockResolvedValueOnce(null);
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledWith(
      `Problem parsing google sheets response, please check sheet to see if your signup went through before resubmitting`,
    );
  });

  it("Should say the season is ongoing", async () => {
    signupSpy.mockResolvedValueOnce(result("season_started"));
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledWith(
      `${signedUp}\nThe season is already ongoing, the team will be placed on the waitlist to fill in for teams that drop out.`,
    );
  });

  it("Should say the signup missed the priority window", async () => {
    signupSpy.mockResolvedValueOnce(result("after_prio_window"));
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledWith(
      `${signedUp}\nSignup occurred after the priority window ended.`,
    );
  });

  describe("errors", () => {
    const expectPrivateReply = (message: string) => {
      expect(interaction.deleteReply).toHaveBeenCalled();
      expect(interaction.followUp).toHaveBeenCalledTimes(1);
      expect(interaction.followUp).toHaveBeenCalledWith({
        content: message,
        ephemeral: true,
      });
    };

    it("Should replace the thinking message with core's reason, privately, when a rule fails", async () => {
      signupSpy.mockRejectedValueOnce(
        new Error("Whoever signs a team up must be one of its players"),
      );
      await command.run(interaction);
      expectPrivateReply(
        "Team not signed up. Error: Whoever signs a team up must be one of its players",
      );
    });

    it("Should add the /link-overstat hint to an overstat mismatch", async () => {
      signupSpy.mockRejectedValueOnce(
        new Error(
          "Overstat provided for Player 1 does not match the overstat already linked to them",
        ),
      );
      await command.run(interaction);
      expectPrivateReply(
        "Team not signed up. Error: Overstat provided for Player 1 does not match the overstat already linked to them. Only the player or an admin can change a linked overstat, with the /link-overstat command",
      );
    });

    it("Should report a failed sheet write privately", async () => {
      signupSpy.mockRejectedValueOnce(new Error("Sheets Failure"));
      await command.run(interaction);
      expectPrivateReply("Team not signed up. Error: Sheets Failure");
    });
  });
});
