import {
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  Message,
  MessagePayload,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { CustomInteraction } from "../../../src/commands/interaction";
import { LinkOverstatCommand } from "../../../src/commands/overstat/link-overstat";
import { OverstatService, AuthService } from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";

describe("Link overstat", () => {
  let basicInteraction: CustomInteraction;

  let linkOverstatSpy: jest.SpiedFunction<
    OverstatService["addPlayerOverstatLink"]
  >;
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

  const mockAuthService = provideMagickalMock(AuthService);
  const mockOverstatService = provideMagickalMock(OverstatService);

  let command: LinkOverstatCommand;

  beforeAll(() => {
    command = new LinkOverstatCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
      mockOverstatService,
    );

    basicInteraction = {
      options: {
        getUser: () => null,
        getString: () => "overstat link",
      },
      user: { id: "discord command user id" },
      member: {
        id: "discord member id",
        roles: { cache: [{ id: "discord member id" }] },
      },
      editReply: jest.fn(),
      invisibleReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    } as unknown as CustomInteraction;
  });

  beforeEach(() => {
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    editReplySpy.mockClear();
    followUpSpy = jest.spyOn(basicInteraction, "followUp");
    followUpSpy.mockClear();
    linkOverstatSpy = jest.spyOn(mockOverstatService, "addPlayerOverstatLink");
    linkOverstatSpy.mockClear();
    jest
      .spyOn(mockAuthService, "can")
      .mockImplementation((actor, permission) =>
        Promise.resolve(
          permission === "scrim_admin" &&
            actor.roleIds.includes("discord admin id"),
        ),
      );
  });

  it("Should add overstat id to normal member", async () => {
    linkOverstatSpy.mockReturnValueOnce(Promise.resolve("db id"));
    await command.run(basicInteraction);
    expect(linkOverstatSpy).toHaveBeenCalledWith(
      { id: "discord command user id" },
      "overstat link",
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      "<@discord command user id>'s overstat set to overstat link",
    );
  });

  it("Should add overstat id to normal member trying to assign themselves", async () => {
    const selfInteraction = {
      options: {
        getUser: () => ({
          id: "discord command user id",
          displayName: "display name",
        }),
        getString: () => "overstat link",
      },
      user: { id: "discord command user id" },
      member: {
        id: "discord command user id",
        roles: { cache: [{ id: "discord command user id" }] },
      },
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    } as unknown as CustomInteraction;

    followUpSpy = jest.spyOn(selfInteraction, "followUp");
    followUpSpy.mockClear();

    linkOverstatSpy.mockReturnValueOnce(Promise.resolve("db id"));
    await command.run(selfInteraction);
    expect(linkOverstatSpy).toHaveBeenCalledWith(
      { displayName: "display name", id: "discord command user id" },
      "overstat link",
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      "<@discord command user id>'s overstat set to overstat link",
    );
  });

  it("Should add overstat id to a member when admin using command", async () => {
    const adminInteraction = {
      options: {
        getUser: () => ({
          id: "discord getUser id",
          displayName: "display name",
        }),
        getString: () => "overstat link",
      },
      user: { id: "discord command user id" },
      member: {
        id: "discord admin id",
        roles: { cache: [{ id: "discord admin id" }] },
      },
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    } as unknown as CustomInteraction;

    followUpSpy = jest.spyOn(adminInteraction, "followUp");
    followUpSpy.mockClear();
    linkOverstatSpy.mockReturnValueOnce(Promise.resolve("db id"));
    await command.run(adminInteraction);
    expect(linkOverstatSpy).toHaveBeenCalledWith(
      { id: "discord getUser id", displayName: "display name" },
      "overstat link",
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      "<@discord getUser id>'s overstat set to overstat link",
    );
  });

  describe("Errors", () => {
    it("Should reply with an error if overstat service fails", async () => {
      linkOverstatSpy.mockImplementationOnce(() => {
        throw Error("The database fell asleep");
      });

      await command.run(basicInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Overstat not linked. Error: The database fell asleep",
      );
    });

    it("Should reply with an error if normal member tries to link someone else", async () => {
      const memberInteraction = {
        options: {
          getUser: () => ({
            id: "discord getUser id",
            displayName: "display name",
          }),
          getString: () => "overstat link",
        },
        user: { id: "discord command user id" },
        member: {
          id: "discord member id",
          roles: { cache: [{ id: "discord member id" }] },
        },
        editReply: jest.fn(),
        invisibleReply: jest.fn(),
        followUp: jest.fn(),
        deleteReply: jest.fn(),
      } as unknown as CustomInteraction;
      editReplySpy = jest.spyOn(memberInteraction, "editReply");
      editReplySpy.mockClear();
      await command.run(memberInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Admin permissions not found for this user. You may only run this command for yourself.",
      );
    });

    it("Should check the caller's roles, not those of the player being linked", async () => {
      const canSpy = jest.spyOn(mockAuthService, "can");
      canSpy.mockClear();
      const memberInteraction = {
        options: {
          // The target is an admin; that must not authorize the caller.
          getUser: () => ({
            id: "discord admin id",
            displayName: "admin",
            roles: { cache: [{ id: "discord admin id" }] },
          }),
          getString: () => "overstat link",
        },
        user: { id: "discord command user id" },
        member: {
          id: "discord command user id",
          displayName: "caller",
          roles: { cache: [{ id: "discord member id" }] },
        },
        editReply: jest.fn(),
        invisibleReply: jest.fn(),
        followUp: jest.fn(),
        deleteReply: jest.fn(),
      } as unknown as CustomInteraction;
      editReplySpy = jest.spyOn(memberInteraction, "editReply");
      editReplySpy.mockClear();
      linkOverstatSpy.mockClear();
      await command.run(memberInteraction);
      expect(canSpy).toHaveBeenCalledWith(
        {
          id: "discord command user id",
          displayName: "caller",
          roleIds: ["discord member id"],
        },
        "scrim_admin",
      );
      expect(linkOverstatSpy).not.toHaveBeenCalled();
      expect(editReplySpy).toHaveBeenCalledWith(
        "Admin permissions not found for this user. You may only run this command for yourself.",
      );
    });
  });
});
