import {
  ChatInputCommandInteraction,
  GuildMember,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  Message,
  MessagePayload,
  User,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { MockAdminCommand, MockMemberCommand } from "../mocks/command.mock";
import { AuthService } from "@vesa-gg/core";
import { AlertService } from "../../src/services/alert";
import { provideMagickalMock } from "../mocks/magickal-mock";
import { CustomInteraction } from "../../src/commands/interaction";

describe("abstract command", () => {
  let basicInteraction: ChatInputCommandInteraction;
  let noMemberInteraction: ChatInputCommandInteraction;
  let unAuthorizedMemberInteraction: ChatInputCommandInteraction;
  const authMock = provideMagickalMock(AuthService);

  let runSpy: SpyInstance<
    Promise<void>,
    [interaction: CustomInteraction],
    string
  >;
  let member: GuildMember;
  const theHeuman: User = {
    displayName: "TheHeuman",
    id: "2",
  } as unknown as User;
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

  let adminCommand: MockAdminCommand;
  let memberCommand: MockMemberCommand;

  beforeAll(() => {
    adminCommand = new MockAdminCommand(
      provideMagickalMock(AlertService),
      authMock,
    );
    memberCommand = new MockMemberCommand(provideMagickalMock(AlertService));

    member = {
      id: "authorized",
      roles: { cache: [{ id: "authorized" }] },
    } as unknown as GuildMember;

    basicInteraction = {
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      reply: jest.fn(),
      options: {},
      member,
    } as unknown as ChatInputCommandInteraction;

    noMemberInteraction = {
      options: {
        getUser: () => theHeuman,
        getString: (key: string) => {
          if (key === "reason") {
            return "Prio reason";
          } else if (key === "amount") {
            return "-400";
          }
        },
      },
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      reply: jest.fn(),
      followUp: jest.fn(),
    } as unknown as ChatInputCommandInteraction;

    unAuthorizedMemberInteraction = {
      invisibleReply: jest.fn(),
      reply: jest.fn(),
      editReply: jest.fn(),
      options: {},
      member: {
        id: "unauthorized",
        roles: { cache: [{ id: "unauthorized" }] },
      } as unknown as GuildMember,
    } as unknown as ChatInputCommandInteraction;
  });

  beforeEach(() => {
    runSpy = jest.spyOn(adminCommand, "run");

    jest
      .spyOn(authMock, "can")
      .mockImplementation((actor, permission) =>
        Promise.resolve(
          permission === "scrim_admin" && actor.roleIds.includes("authorized"),
        ),
      );
  });

  it("Should call admin command run method", async () => {
    runSpy.mockClear();
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    await adminCommand.execute(basicInteraction);
    expect(runSpy).toHaveBeenCalledWith(
      new CustomInteraction(basicInteraction),
    );
  });

  it("Should call member command run method", async () => {
    runSpy = jest.spyOn(memberCommand, "run");
    runSpy.mockClear();
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    await memberCommand.execute(basicInteraction);
    expect(runSpy).toHaveBeenCalledWith(
      new CustomInteraction(basicInteraction),
    );
    expect(editReplySpy).not.toHaveBeenCalled();
  });

  describe("errors", () => {
    it("should not call run command because there is no member", async () => {
      runSpy.mockClear();
      followUpSpy = jest.spyOn(noMemberInteraction, "followUp");
      await adminCommand.execute(noMemberInteraction);
      expect(followUpSpy).toHaveBeenCalledWith({
        content:
          "Error executing undefined. Error: Interaction not triggered by guild member",
        ephemeral: true,
      });
      expect(runSpy).not.toHaveBeenCalled();
    });

    it("should not call run command because member is not authorized", async () => {
      runSpy.mockClear();
      editReplySpy = jest.spyOn(unAuthorizedMemberInteraction, "editReply");
      await adminCommand.execute(unAuthorizedMemberInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "You need the scrim_admin permission to run this command",
      );
      expect(runSpy).not.toHaveBeenCalled();
    });
  });
});
