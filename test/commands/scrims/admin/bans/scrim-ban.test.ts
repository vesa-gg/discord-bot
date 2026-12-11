import {
  GuildMember,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  Message,
  MessagePayload,
  Snowflake,
  User,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { ScrimBanCommand } from "../../../../../src/commands/scrims/admin/bans/scrim-ban";
import { CustomInteraction } from "../../../../../src/commands/interaction";
import { AlertService } from "../../../../../src/services/alert";
import { provideMagickalMock } from "../../../../mocks/magickal-mock";
import {
  Actor,
  AuthService,
  BannedPlayerSignup,
  DiscordUserRef,
  ScrimBanResult,
  SignupService,
} from "@vesa-gg/core";

describe("Scrim ban", () => {
  // this is supposed to be a Snowflake but I don't want to mock it strings work just fine
  const channelId = "some id" as unknown as Snowflake;
  let basicInteraction: CustomInteraction;
  let singleUserInteraction: CustomInteraction;

  let banPlayersSpy: jest.SpiedFunction<SignupService["banPlayers"]>;
  let member: GuildMember;
  const supreme: User = { displayName: "Supreme", id: "1" } as unknown as User;
  let editReplySpy: SpyInstance<
    Promise<Message<boolean>>,
    [reply: string | InteractionEditReplyOptions | MessagePayload],
    string
  >;
  let followUpSpy: SpyInstance<
    Promise<Message<boolean>>,
    [reply: string | InteractionReplyOptions | MessagePayload],
    string
  >;

  const mockSignupService = provideMagickalMock(SignupService);
  const banResult = (
    banIds: string[],
    changes: Partial<ScrimBanResult> = {},
  ): ScrimBanResult => ({
    startDate: new Date("2025-01-12T00:00:00-05:00"),
    endDate: new Date("2025-01-13T23:59:59-05:00"),
    banIds,
    removed: [],
    failed: [],
    signupCheckFailed: false,
    ...changes,
  });

  type BanInput = Parameters<SignupService["banPlayers"]>[2];

  let command: ScrimBanCommand;

  beforeAll(() => {
    command = new ScrimBanCommand(
      provideMagickalMock(AlertService),
      provideMagickalMock(AuthService),
      mockSignupService,
    );

    member = {
      roles: { cache: [] },
    } as unknown as GuildMember;

    let singleUserInteractionGetUserCount = 0;

    basicInteraction = {
      options: {
        getUser: () => supreme,
        getString: (key: string) => {
          if (key === "reason") {
            return "Ban reason";
          }
        },
        getDateTime: (key: string) => {
          if (key === "startdate") {
            return new Date("2025-01-12T00:00:00-05:00");
          } else if (key === "enddate") {
            return new Date("2025-01-13T00:00:00-05:00");
          }
        },
        getNumber: () => -400,
      },
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
      channelId,
      member,
      user: {
        id: "command invoker",
      },
    } as unknown as CustomInteraction;

    singleUserInteraction = {
      options: {
        getUser: () => {
          if (singleUserInteractionGetUserCount === 0) {
            singleUserInteractionGetUserCount++;
            return supreme;
          }
        },
        getString: (key: string) => {
          if (key === "reason") {
            return "Ban reason";
          }
        },
        getDateTime: (key: string) => {
          if (key === "startdate") {
            return null;
          } else if (key === "enddate") {
            return new Date("2025-01-13T00:00:00-05:00");
          }
        },
        getNumber: () => -400,
      },
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
      channelId,
      member,
      user: {
        id: "command invoker",
      },
    } as unknown as CustomInteraction;

    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    editReplySpy.mockClear();
    followUpSpy = jest.spyOn(basicInteraction, "followUp");
    followUpSpy.mockClear();

    banPlayersSpy = jest.spyOn(mockSignupService, "banPlayers");
    banPlayersSpy.mockClear();
    banPlayersSpy.mockResolvedValue(banResult([]));
  });

  it("Should ban 1 user", async () => {
    const fakeDate = new Date("2024-12-14T22:30:00-05:00");

    banPlayersSpy.mockImplementation(
      (_actor: Actor, usersToBan: DiscordUserRef[], ban: BanInput) => {
        expect(usersToBan).toEqual([supreme]);
        expect(ban).toEqual({
          lastDay: new Date("2025-01-13T00:00:00-05:00"),
          startDate: null,
          reason: "Ban reason",
        });
        return Promise.resolve(banResult(["db id"], { startDate: fakeDate }));
      },
    );

    followUpSpy = jest.spyOn(singleUserInteraction, "followUp");
    await command.run(singleUserInteraction);
    expect(followUpSpy).toHaveBeenCalledWith(
      `Scrim banned the following player from <t:${Math.floor(fakeDate.valueOf() / 1000)}:f> to <t:${Math.floor(new Date("2025-01-13T23:59:59-05:00").valueOf() / 1000)}:f>\nReason: Ban reason.\nID's:\n<@1> ban id: db id\nAdded by <@command invoker>`,
    );
    // if this is failing, and you haven't changed the amount of assertions, take a look a little higher in the log to see if the addBanSpy was called with differing values
    expect.assertions(3);
  });

  it("Should ban multiple users", async () => {
    banPlayersSpy.mockImplementation(
      (_actor: Actor, usersToBan: DiscordUserRef[], ban: BanInput) => {
        expect(usersToBan).toEqual([supreme, supreme, supreme]);
        expect(ban.reason).toEqual("Ban reason");
        return Promise.resolve(banResult(["db id", "db id 2", "db id 3"]));
      },
    );

    followUpSpy = jest.spyOn(basicInteraction, "followUp");
    await command.run(basicInteraction);
    expect(followUpSpy).toHaveBeenCalledWith(
      `Scrim banned the following players from ${command.formatDate(new Date("2025-01-12T00:00:00-05:00"))} to ${command.formatDate(new Date("2025-01-13T23:59:59-05:00"))}\nReason: Ban reason.\nID's:\n<@1> ban id: db id\n<@1> ban id: db id 2\n<@1> ban id: db id 3\nAdded by <@command invoker>`,
    );
    // if this is failing, and you haven't changed the amount of assertions, take a look a little higher in the log to see if the addBanSpy was called with differing values
    expect.assertions(3);
  });

  it("Should reply with an error if addBan fails", async () => {
    banPlayersSpy.mockRejectedValue("The database fell asleep");

    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    await command.run(basicInteraction);
    expect(editReplySpy).toHaveBeenCalledWith(
      "Error while executing scrim ban: The database fell asleep",
    );
  });
  describe("signups with banned players", () => {
    const banMessage = () =>
      `Scrim banned the following players from ${command.formatDate(new Date("2025-01-12T00:00:00-05:00"))} to ${command.formatDate(new Date("2025-01-13T23:59:59-05:00"))}\nReason: Ban reason.\nID's:\n<@1> ban id: db id\n<@1> ban id: db id 2\n<@1> ban id: db id 3\nAdded by <@command invoker>`;
    const signup = (teamName: string): BannedPlayerSignup => ({
      scrimId: "scrim id",
      discordChannel: "scrim channel",
      scrimDate: new Date("2025-01-13T01:00:00Z"),
      teamName,
      bannedPlayers: [supreme],
    });

    const banIds = ["db id", "db id 2", "db id 3"];

    beforeEach(() => {
      followUpSpy = jest.spyOn(basicInteraction, "followUp");
    });

    it("Should remove signups in the ban window and list them", async () => {
      banPlayersSpy.mockResolvedValue(
        banResult(banIds, { removed: [signup("Team A")] }),
      );

      await command.run(basicInteraction);

      expect(banPlayersSpy).toHaveBeenCalledWith(
        expect.anything(),
        [supreme, supreme, supreme],
        {
          lastDay: new Date("2025-01-13T00:00:00-05:00"),
          startDate: new Date("2025-01-12T00:00:00-05:00"),
          reason: "Ban reason",
        },
      );
      expect(followUpSpy).toHaveBeenCalledWith(
        banMessage() +
          `\nRemoved from upcoming scrims:\n- __Team A__ in <#scrim channel> on ${command.formatDate(new Date("2025-01-13T01:00:00Z"))} (<@1>)`,
      );
    });

    it("Should list signups it could not remove", async () => {
      banPlayersSpy.mockResolvedValue(
        banResult(banIds, {
          failed: [{ signup: signup("Team B"), error: "Error: db down" }],
        }),
      );

      await command.run(basicInteraction);

      expect(followUpSpy).toHaveBeenCalledWith(
        banMessage() +
          `\nCould not remove these signups, please remove them by hand:\n- __Team B__ in <#scrim channel> on ${command.formatDate(new Date("2025-01-13T01:00:00Z"))} (<@1>) (Error: db down)`,
      );
    });

    it("Should still confirm the ban if checking signups fails", async () => {
      banPlayersSpy.mockResolvedValue(
        banResult(banIds, { signupCheckFailed: true }),
      );

      await command.run(basicInteraction);

      expect(followUpSpy).toHaveBeenCalledWith(
        banMessage() +
          "\nCould not check upcoming scrim signups for the banned players, please check them by hand.",
      );
    });
  });
});
