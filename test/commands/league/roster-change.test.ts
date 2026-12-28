import { GuildMember, User } from "discord.js";
import { CustomInteraction } from "../../../src/commands/interaction";
import { RosterChangeCommand } from "../../../src/commands/league/roster-change";
import {
  getPlayerOverstatUrl,
  LeagueService,
  StaticValueService,
} from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { DiscordService } from "../../../src/services/discord";
import { provideMagickalMock } from "../../mocks/magickal-mock";

// Core owns the league rules and overstat links; these tests mock core and
// only check what the bot sends it and how the bot replies.
jest.mock("../../../src/config", () => ({ appConfig: {} }));

describe("Roster change", () => {
  const overstats = {
    player1: getPlayerOverstatUrl("1"),
    player2: getPlayerOverstatUrl("2"),
  };
  const requestingMember = {
    displayName: "Requesting User",
    id: "player1id",
  } as GuildMember;
  const playerOut = { displayName: "Player 1", id: "player1id" } as User;
  const playerIn = { displayName: "Player 2", id: "player2id" } as User;

  const mockLeagueService = provideMagickalMock(LeagueService);
  const mockStaticValueService = provideMagickalMock(StaticValueService);
  const mockDiscordService = provideMagickalMock(DiscordService);
  const command = new RosterChangeCommand(
    provideMagickalMock(AlertService),
    mockLeagueService,
    mockStaticValueService,
    mockDiscordService,
  );
  const inputNames = command.inputNames;

  let stringInputs: Record<string, string | null>;
  let interaction: CustomInteraction;
  let isLeagueMemberSpy: jest.SpiedFunction<DiscordService["isLeagueMember"]>;
  let rosterChangeSpy: jest.SpiedFunction<LeagueService["rosterChange"]>;

  // What core returns once it has written, with the links it resolved.
  const resultWith = (
    outLink: string | undefined,
    inLink: string | undefined,
    rowNumber: number | null = 0,
  ) => ({
    rowNumber,
    sheetUrl: "https://docs.google.com/spreadsheets/d/mock_roster_sheet_id",
    tabName: "mock_roster_tab_name",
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
        getChoice: (key: string) =>
          key === inputNames.teamDivision ? 4 : null,
      },
      member: requestingMember,
    } as unknown as CustomInteraction;

    rosterChangeSpy = jest
      .spyOn(mockLeagueService, "rosterChange")
      .mockResolvedValue(resultWith(overstats.player1, overstats.player2));
    jest
      .spyOn(mockStaticValueService, "getSubApprovalRoleId")
      .mockResolvedValue("sub-approval-role-id");
    isLeagueMemberSpy = jest
      .spyOn(mockDiscordService, "isLeagueMember")
      .mockResolvedValue(true);
  });

  it("Should only check that the incoming player is in the League Discord", async () => {
    await command.run(interaction);
    expect(isLeagueMemberSpy.mock.calls).toEqual([["player2id"]]);
    expect(rosterChangeSpy).toHaveBeenCalledTimes(1);
  });

  it("Should send the raw inputs to core and show the links core resolved", async () => {
    await command.run(interaction);
    expect(rosterChangeSpy).toHaveBeenCalledWith(
      "Division4",
      "Dude Cube",
      { name: "Player 1", discordId: "player1id", overstatLink: undefined },
      {
        name: "Player 2",
        discordId: "player2id",
        overstatLink: overstats.player2,
      },
      requestingMember,
      "None",
    );
    expect(interaction.followUp).toHaveBeenCalledWith(
      `Roster change requested for __Dude Cube__ (Division4)\nRemoving <@player1id> [Overstat](<${overstats.player1}>)\nAdding <@player2id> [Overstat](<${overstats.player2}>)\n[Sheet row #0](<https://docs.google.com/spreadsheets/d/mock_roster_sheet_id>)\nNavigate to the "mock_roster_tab_name" tab at the bottom of the sheet\n<@&sub-approval-role-id>`,
    );
  });

  it("Should leave out the sheet row when core returns none", async () => {
    rosterChangeSpy.mockResolvedValueOnce({
      ...resultWith(overstats.player1, overstats.player2, null),
      sheetUrl: null,
      tabName: null,
    });
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledTimes(1);
    expect(interaction.followUp).toHaveBeenCalledWith(
      `Roster change requested for __Dude Cube__ (Division4)\nRemoving <@player1id> [Overstat](<${overstats.player1}>)\nAdding <@player2id> [Overstat](<${overstats.player2}>)\n<@&sub-approval-role-id>`,
    );
  });

  it("Should pass a player-out link when one is given", async () => {
    stringInputs[inputNames.playerOutInputNames.overstatLink] =
      overstats.player1;
    await command.run(interaction);
    expect(rosterChangeSpy.mock.calls[0][2]).toEqual({
      name: "Player 1",
      discordId: "player1id",
      overstatLink: overstats.player1,
    });
  });

  it("Should post no-overstat instructions when core resolves no link for the player added", async () => {
    rosterChangeSpy.mockResolvedValueOnce(
      resultWith(overstats.player1, undefined),
    );
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledTimes(2);
    expect(interaction.followUp).toHaveBeenLastCalledWith(
      `<@player1id> No overstat provided for the player being added, create a ticket to finalize this change https://discord.com/channels/1292412338749837383/1354736726748172429. You'll need to provide screenshots of the entire screen showing their ranked stats from the last two seasons in the ticket.`,
    );
  });

  it("Should warn when the sheet response can't be parsed", async () => {
    rosterChangeSpy.mockResolvedValueOnce(
      resultWith(undefined, overstats.player2, null),
    );
    await command.run(interaction);
    expect(interaction.followUp).toHaveBeenCalledWith(
      `Problem parsing google sheets response, please check sheet to see if your roster change went through before resubmitting\n<https://docs.google.com/spreadsheets/d/mock_roster_sheet_id>`,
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

    it("Should refuse an incoming player who isn't in the League Discord, without saving", async () => {
      isLeagueMemberSpy.mockResolvedValueOnce(false);
      await command.run(interaction);
      expect(rosterChangeSpy).not.toHaveBeenCalled();
      expectPrivateReply(
        "Roster change not made. Player 2 isn't in the League Discord. They need to join it first, then you can send this again",
      );
    });

    it("Should ask to try again, without saving, when Discord can't be asked", async () => {
      isLeagueMemberSpy.mockRejectedValueOnce(new Error("Discord failure"));
      await command.run(interaction);
      expect(rosterChangeSpy).not.toHaveBeenCalled();
      expectPrivateReply(
        "Roster change not made. Couldn't check whether Player 2 is in the League Discord. Try again in a moment, and ping an admin if it keeps happening",
      );
    });

    it("Should replace the thinking message with core's reason, privately, when a rule fails", async () => {
      rosterChangeSpy.mockRejectedValueOnce(
        new Error(
          "Player 1 has no overstat linked. Provide their overstat link, or say they don't have one",
        ),
      );
      await command.run(interaction);
      expectPrivateReply(
        "Roster change not made. Error: Player 1 has no overstat linked. Provide their overstat link, or say they don't have one",
      );
    });

    it("Should add the /link-overstat hint to an overstat mismatch", async () => {
      rosterChangeSpy.mockRejectedValueOnce(
        new Error(
          "Overstat provided for Player 2 does not match the overstat already linked to them",
        ),
      );
      await command.run(interaction);
      expectPrivateReply(
        "Roster change not made. Error: Overstat provided for Player 2 does not match the overstat already linked to them. Only the player or an admin can change a linked overstat, with the /link-overstat command",
      );
    });

    it("Should report a failed save privately", async () => {
      rosterChangeSpy.mockRejectedValueOnce(new Error("Nhost failure"));
      await command.run(interaction);
      expectPrivateReply("Roster change not made. Error: Nhost failure");
    });

    it("Should say the request was saved when the public post fails", async () => {
      jest
        .mocked(interaction.followUp)
        .mockRejectedValueOnce(new Error("Discord failure"));
      await command.run(interaction);
      expect(rosterChangeSpy).toHaveBeenCalledTimes(1);
      expect(interaction.deleteReply).toHaveBeenCalled();
      expect(interaction.followUp).toHaveBeenCalledTimes(2);
      expect(interaction.followUp).toHaveBeenLastCalledWith({
        content:
          "Problem posting your roster change for __Dude Cube__ to Discord. It was saved, so please don't resubmit it. Ping an admin with this error message so they can review it\nError: Discord failure",
        ephemeral: true,
      });
    });

    it("Should keep the public post and send the no-overstat instructions privately when posting them fails", async () => {
      rosterChangeSpy.mockResolvedValueOnce(
        resultWith(overstats.player1, undefined),
      );
      jest
        .mocked(interaction.followUp)
        .mockResolvedValueOnce(undefined as never)
        .mockRejectedValueOnce(new Error("Discord failure"));
      await command.run(interaction);
      expect(interaction.deleteReply).not.toHaveBeenCalled();
      expect(interaction.followUp).toHaveBeenCalledTimes(3);
      expect(interaction.followUp).toHaveBeenLastCalledWith({
        content:
          "No overstat provided for the player being added, create a ticket to finalize this change https://discord.com/channels/1292412338749837383/1354736726748172429. You'll need to provide screenshots of the entire screen showing their ranked stats from the last two seasons in the ticket.",
        ephemeral: true,
      });
    });

    it("Should not save when the approval role can't be looked up", async () => {
      jest
        .spyOn(mockStaticValueService, "getSubApprovalRoleId")
        .mockRejectedValueOnce(new Error("Nhost failure"));
      await expect(command.run(interaction)).rejects.toThrow("Nhost failure");
      expect(rosterChangeSpy).not.toHaveBeenCalled();
    });
  });
});
