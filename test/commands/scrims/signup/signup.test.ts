import {
  GuildMember,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  InteractionResponse,
  Message,
  MessagePayload,
  User,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { CustomInteraction } from "../../../../src/commands/interaction";
import { SignupCommand } from "../../../../src/commands/scrims/signup/sign-up";
import { AlertService } from "../../../../src/services/alert";
import { provideMagickalMock } from "../../../mocks/magickal-mock";
import {
  ScrimType,
  Scrim,
  ScrimSignup,
  PrioService,
  SignupService,
  ScrimService,
  StaticValueService,
} from "@vesa-gg/core";

describe("Sign up", () => {
  let basicInteraction: CustomInteraction;
  let replySpy: SpyInstance<
    Promise<InteractionResponse<boolean>>,
    [reply: string | InteractionReplyOptions | MessagePayload],
    string
  >;
  let editReplySpy: SpyInstance<
    Promise<Message<boolean>>,
    [options: string | InteractionEditReplyOptions | MessagePayload],
    string
  >;
  let followUpSpy: SpyInstance<
    Promise<Message<boolean>>,
    [reply: string | InteractionReplyOptions | MessagePayload],
    string
  >;
  let signupAddTeamSpy: jest.SpiedFunction<SignupService["addTeam"]>;

  let command: SignupCommand;
  let notInServer: string[];

  const signupMember = {
    displayName: "Signup User",
    id: "signupPlayerId",
    roles: { cache: [{ id: "roleId" }] },
  } as unknown as GuildMember;

  const signupActor = {
    id: "signupPlayerId",
    displayName: "Signup User",
    roleIds: ["roleId"],
  };

  const mockScrimSignups = provideMagickalMock(SignupService);
  const mockPrioService = provideMagickalMock(PrioService);
  const mockScrimService = provideMagickalMock(ScrimService);
  const mockStaticValueService = provideMagickalMock(StaticValueService);

  const player1 = {
    displayName: "Player 1",
    id: "player1id",
  } as User;

  const player2 = {
    displayName: "Player 2",
    id: "player2id",
  } as User;

  const player3 = {
    displayName: "Player 3",
    id: "player3id",
  } as User;

  const signupPlayers = [player1, player2, player3];

  beforeAll(() => {
    basicInteraction = {
      channelId: "forum thread id",
      reply: jest.fn(),
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      followUp: jest.fn(),
      options: {
        getUser: (key: string) => {
          if (key === "player1") {
            return player1;
          } else if (key === "player2") {
            return player2;
          } else {
            return player3;
          }
        },
        getMember: (key: string) => (notInServer.includes(key) ? null : {}),
        getString: () => "team name",
      },
      member: signupMember,
    } as unknown as CustomInteraction;
    replySpy = jest.spyOn(basicInteraction, "reply");
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    followUpSpy = jest.spyOn(basicInteraction, "followUp");
    signupAddTeamSpy = jest.spyOn(mockScrimSignups, "addTeam");
    signupAddTeamSpy.mockResolvedValue({
      date: new Date(),
      players: [
        {
          displayName: "Player 1",
          discordId: "player1id",
          id: "db player id 0",
        },
        {
          displayName: "Player 2",
          discordId: "player2id",
          id: "db player id 1",
        },
        {
          displayName: "Player 3",
          discordId: "player3id",
          id: "db player id 2",
        },
      ],
      signupId: "scrim signup db id",
      signupPlayer: {
        displayName: "Signup User",
        discordId: "signupPlayerId",
        id: "db player id",
      },
      teamName: "team name",
    } as unknown as ScrimSignup);
  });

  beforeEach(() => {
    notInServer = [];
    replySpy.mockClear();
    editReplySpy.mockClear();
    followUpSpy.mockClear();
    signupAddTeamSpy.mockClear();
    jest
      .spyOn(mockStaticValueService, "requireOverstatForSignup")
      .mockResolvedValue(true);
    command = new SignupCommand(
      provideMagickalMock(AlertService),
      mockScrimSignups,
      mockPrioService,
      mockScrimService,
      mockStaticValueService,
    );
  });

  it("Should complete signup and show admin override warning when overstat is required", async () => {
    await command.run(basicInteraction);
    expect(signupAddTeamSpy).toHaveBeenCalledWith(
      "forum thread id",
      "team name",
      signupActor,
      signupPlayers,
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      `team name\n<@player1id>, <@player2id>, <@player3id>\nSigned up by <@signupPlayerId>.\nscrim signup db id`,
    );
    expect(followUpSpy).toHaveBeenCalledWith({
      content:
        "Your admin role overrode missing overstats for: Player 1, Player 2, Player 3",
      ephemeral: true,
    });
  });

  it("Should name every player who isn't in the scrim Discord, without saving", async () => {
    notInServer = ["player1", "player3"];
    await command.run(basicInteraction);
    expect(signupAddTeamSpy).not.toHaveBeenCalled();
    expect(basicInteraction.invisibleReply).toHaveBeenLastCalledWith(
      "Team not signed up. Not in the scrim Discord: Player 1, Player 3. They need to join it first, then you can send this again",
    );
  });

  it("Should complete signup and show overstat encouragement when overstat is not required", async () => {
    jest
      .spyOn(mockStaticValueService, "requireOverstatForSignup")
      .mockResolvedValueOnce(false);
    await command.run(basicInteraction);
    expect(followUpSpy).toHaveBeenCalledWith({
      content:
        "The following players have not linked their Overstat: Player 1, Player 2, Player 3. To accurately sort your team in the future, please let them know to link their Overstat by following the pinned instructions in https://discord.com/channels/1043350338574495764/1341877592139104376",
      ephemeral: true,
    });
  });

  it("Should complete signup but include prio warnings", async () => {
    jest
      .spyOn(mockScrimService, "getScrim")
      .mockReturnValueOnce(
        Promise.resolve({ scrimType: ScrimType.regular } as Scrim),
      );
    jest.spyOn(mockPrioService, "getTeamPrioForScrim").mockReturnValueOnce(
      Promise.resolve([
        {
          prio: { amount: -1, reasons: "TheHeuman: Broke rules;" },
        } as ScrimSignup,
      ]),
    );
    await command.run(basicInteraction);
    expect(signupAddTeamSpy).toHaveBeenCalledWith(
      "forum thread id",
      "team name",
      signupActor,
      signupPlayers,
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      `team name\n<@player1id>, <@player2id>, <@player3id>\nSigned up by <@signupPlayerId>.\nscrim signup db id`,
    );
    expect(followUpSpy).toHaveBeenCalledWith({
      content:
        "This team has prio entries which will be in effect for the scrim.\nTheHeuman: Broke rules;\nTotal prio amount: -1",
      ephemeral: true,
    });
  });

  it("Should complete signup without prio warning when prio type is off", async () => {
    jest
      .spyOn(mockScrimService, "getScrim")
      .mockReturnValueOnce(
        Promise.resolve({ scrimType: ScrimType.tournament } as Scrim),
      );
    const getTeamPrioSpy = jest.spyOn(mockPrioService, "getTeamPrioForScrim");
    getTeamPrioSpy.mockClear();
    await command.run(basicInteraction);
    expect(followUpSpy).toHaveBeenCalledWith(
      `team name\n<@player1id>, <@player2id>, <@player3id>\nSigned up by <@signupPlayerId>.\nscrim signup db id`,
    );
    expect(getTeamPrioSpy).not.toHaveBeenCalled();
    expect(followUpSpy).not.toHaveBeenCalledWith(
      expect.objectContaining({
        content: expect.stringContaining("prio entries"),
      }),
    );
  });

  it("Should complete signup without warnings", async () => {
    signupAddTeamSpy.mockReturnValueOnce(
      Promise.resolve({
        signupId: "scrim signup db id",
        players: [
          {
            discordId: player1.id,
            id: "player db id 1",
            displayName: player1.displayName,
            overstatId: "1",
          },
          {
            discordId: player2.id,
            id: "player db id 2",
            displayName: player2.displayName,
            overstatId: "2",
          },
          {
            discordId: player3.id,
            id: "player db id 3",
            displayName: player3.displayName,
            overstatId: "3",
          },
        ],
        signupPlayer: {
          discordId: player1.id,
          displayName: player1.displayName,
          id: "player db id 1",
        },
        teamName: "team name",
        date: new Date(),
      }),
    );
    await command.run(basicInteraction);
    expect(signupAddTeamSpy).toHaveBeenCalledWith(
      "forum thread id",
      "team name",
      signupActor,
      signupPlayers,
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      `team name\n<@player1id>, <@player2id>, <@player3id>\nSigned up by <@signupPlayerId>.\nscrim signup db id`,
    );
    expect(followUpSpy).not.toHaveBeenCalledWith(
      "Your admin role overrode missing overstats",
    );
  });

  describe("errors", () => {
    it("should not create scrim because the signup service had an error", async () => {
      signupAddTeamSpy.mockImplementationOnce(async () => {
        throw Error("DB Failure");
      });
      editReplySpy = jest.spyOn(basicInteraction, "editReply");
      await command.run(basicInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Team not signed up. Error: DB Failure",
      );
    });
  });
});
