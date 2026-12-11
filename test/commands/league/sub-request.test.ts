import { GuildMember, User } from "discord.js";
import { CustomInteraction } from "../../../src/commands/interaction";
import { LeagueSubRequestCommand } from "../../../src/commands/league/sub-request";
import {
  getPlayerOverstatUrl,
  LeagueService,
  OverstatService,
  StaticValueService,
} from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";

// Core owns the league rules and overstat links; these tests mock core and
// only check what the bot sends it and how the bot replies.
describe("Sub request", () => {
  const overstats = {
    player1: getPlayerOverstatUrl("1"),
    player2: getPlayerOverstatUrl("2"),
  };
  const requestingMember = {
    displayName: "Signup User",
    id: "player1id",
  } as GuildMember;
  const playerOut = { displayName: "Player 1", id: "player1id" } as User;
  const playerIn = { displayName: "Player 2", id: "player2id" } as User;

  const mockLeagueService = provideMagickalMock(LeagueService);
  const mockOverstatService = provideMagickalMock(OverstatService);
  const mockStaticValueService = provideMagickalMock(StaticValueService);
  const command = new LeagueSubRequestCommand(
    provideMagickalMock(AlertService),
    mockLeagueService,
    mockOverstatService,
    mockStaticValueService,
  );
  const inputNames = command.inputNames;

  let stringInputs: Record<string, string | null>;
  let weekNumber: number;
  let interaction: CustomInteraction;
  let subRequestSpy: jest.SpiedFunction<LeagueService["subRequest"]>;

  // What core returns once it has written, with the links it resolved.
  const resultWith = (
    outLink: string | undefined,
    inLink: string | undefined,
    rowNumber: number | null = 0,
  ) => ({
    rowNumber,
    sheetUrl: "https://docs.google.com/spreadsheets/d/mock_sub_sheet_id",
    tabName: "mock_sub_tab_name",
    playerOut: {
      name: "Player 1",
      discordId: "player1id",
      overstatLink: outLink,
    },
    playerIn: {
      name: "Player 2",
      discordId: "player2id",
      overstatLink: inLink,
    },
  });

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    weekNumber = 4; // Week1
    stringInputs = {
      [inputNames.teamName]: "Dude Cube",
      [inputNames.playerInInputNames.overstatLink]: overstats.player2,
      [inputNames.playerOutInputNames.overstatLink]: null,
      [inputNames.additionalComments]: "None",
    };
    interaction = {
      invisibleReply: jest.fn(),
      deferReply: jest.fn(),
      deleteReply: jest.fn(),
      followUp: jest.fn(),
      options: {
        getUser: (key: string) =>
          key === inputNames.playerOutInputNames.user
            ? playerOut
            : key === inputNames.playerInInputNames.user
              ? playerIn
              : null,
        getString: (key: string) => stringInputs[key] ?? null,
        getChoice: (key: string) => {
          if (key === inputNames.teamDivision) return 4;
          if (key === inputNames.weekNumber) return weekNumber;
          if (key === inputNames.playerInInputNames.division) return 0;
          return null;
        },
      },
      member: requestingMember,
    } as unknown as CustomInteraction;

    subRequestSpy = jest
      .spyOn(mockLeagueService, "subRequest")
      .mockResolvedValue(resultWith(overstats.player1, overstats.player2));
    jest
      .spyOn(mockStaticValueService, "getSubApprovalRoleId")
      .mockResolvedValue("sub-approval-role-id");
  });

  it("Should send the raw inputs to core and show the links core resolved", async () => {
    await command.run(interaction);
    expect(subRequestSpy).toHaveBeenCalledWith(
      "Division4",
      "Dude Cube",
      "Week1",
      { name: "Player 1", discordId: "player1id", overstatLink: undefined },
      {
        name: "Player 2",
        discordId: "player2id",
        overstatLink: overstats.player2,
      },
      "None",
      requestingMember,
      "None",
    );
    expect(interaction.followUp).toHaveBeenCalledWith(
      `Sub requested for __Dude Cube__ (Division4)\nSubbing out <@player1id> [Overstat](<${overstats.player1}>)\nSubbing in <@player2id> [Overstat](<${overstats.player2}>)\nRequested week: Week1\n[Sheet row #0](<https://docs.google.com/spreadsheets/d/mock_sub_sheet_id>)\nNavigate to the "mock_sub_tab_name" tab at the bottom of the sheet\n<@&sub-approval-role-id>`,
    );
  });

  describe("placement weeks", () => {
    let resolveSpy: jest.SpiedFunction<
      OverstatService["resolvePlayerOverstatLinks"]
    >;

    beforeEach(() => {
      weekNumber = 0; // PlacementDay1
      // Core resolves player 1's stored link even though none was typed
      resolveSpy = jest
        .spyOn(mockOverstatService, "resolvePlayerOverstatLinks")
        .mockImplementation(async (players) =>
          players.map((p) =>
            p.discordId === "player1id"
              ? { ...p, overstatLink: overstats.player1 }
              : p,
          ),
        );
    });

    it("Should check the links with core, skip the sheet, and show the resolved links", async () => {
      await command.run(interaction);
      expect(resolveSpy).toHaveBeenCalledWith([
        { name: "Player 1", discordId: "player1id", overstatLink: undefined },
        {
          name: "Player 2",
          discordId: "player2id",
          overstatLink: overstats.player2,
        },
      ]);
      expect(subRequestSpy).not.toHaveBeenCalled();
      expect(interaction.followUp).toHaveBeenCalledWith(
        `Sub requested for __Dude Cube__ (Division4)\nSubbing out <@player1id> [Overstat](<${overstats.player1}>)\nSubbing in <@player2id> [Overstat](<${overstats.player2}>)\nRequested week: PlacementDay1\n<@&sub-approval-role-id>`,
      );
    });

    it("Should reply privately with core's reason when a link is invalid", async () => {
      resolveSpy.mockRejectedValueOnce(
        new Error(
          "Invalid overstat link for Player 2: Not a link to a player overview.",
        ),
      );
      await command.run(interaction);
      expect(subRequestSpy).not.toHaveBeenCalled();
      expect(interaction.deleteReply).toHaveBeenCalled();
      expect(interaction.followUp).toHaveBeenCalledTimes(1);
      expect(interaction.followUp).toHaveBeenCalledWith({
        content:
          "Sub request not made. Error: Invalid overstat link for Player 2: Not a link to a player overview.",
        ephemeral: true,
      });
    });

    it("Should add the /link-overstat hint to an overstat mismatch", async () => {
      resolveSpy.mockRejectedValueOnce(
        new Error(
          "Overstat provided for Player 2 does not match the overstat already linked to them",
        ),
      );
      await command.run(interaction);
      expect(interaction.followUp).toHaveBeenCalledWith({
        content:
          "Sub request not made. Error: Overstat provided for Player 2 does not match the overstat already linked to them. Only the player or an admin can change a linked overstat, with the /link-overstat command",
        ephemeral: true,
      });
    });
  });

  it("Should post no-overstat instructions when core resolves no link for the player subbing in", async () => {
    subRequestSpy.mockResolvedValueOnce(
      resultWith(overstats.player1, undefined),
    );
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledTimes(2);
    expect(interaction.followUp).toHaveBeenLastCalledWith(
      `<@player1id> No overstat provided for the player subbing in, please reply to this message with screenshots of the entire screen showing their ranked stats from the last two seasons in this channel.`,
    );
  });

  it("Should warn when the sheet response can't be parsed", async () => {
    subRequestSpy.mockResolvedValueOnce(
      resultWith(undefined, overstats.player2, null),
    );
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledWith(
      `Problem parsing google sheets response, please check sheet to see if your sub request went through before resubmitting\n<https://docs.google.com/spreadsheets/d/mock_sub_sheet_id>`,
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
      subRequestSpy.mockRejectedValueOnce(
        new Error(
          "Player 2 is in Division2, a higher division than the team's (Division4)",
        ),
      );
      await command.run(interaction);
      expectPrivateReply(
        "Sub request not made. Error: Player 2 is in Division2, a higher division than the team's (Division4)",
      );
    });

    it("Should add the /link-overstat hint to an overstat mismatch", async () => {
      subRequestSpy.mockRejectedValueOnce(
        new Error(
          "Overstat provided for Player 1 does not match the overstat already linked to them",
        ),
      );
      await command.run(interaction);
      expectPrivateReply(
        "Sub request not made. Error: Overstat provided for Player 1 does not match the overstat already linked to them. Only the player or an admin can change a linked overstat, with the /link-overstat command",
      );
    });

    it("Should report a failed sheet write privately", async () => {
      subRequestSpy.mockRejectedValueOnce(new Error("Sheets Failure"));
      await command.run(interaction);
      expectPrivateReply("Sub request not made. Error: Sheets Failure");
    });
  });
});
