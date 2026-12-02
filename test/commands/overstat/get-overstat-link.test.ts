import {
  InteractionEditReplyOptions,
  Message,
  MessagePayload,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { CustomInteraction } from "../../../src/commands/interaction";
import { OverstatService, AuthService } from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { GetOverstatCommand } from "../../../src/commands/overstat/get-overstat";
import { provideMagickalMock } from "../../mocks/magickal-mock";

describe("Get overstat", () => {
  let basicInteraction: CustomInteraction;

  let getOverstatSpy: jest.SpiedFunction<OverstatService["getPlayerOverstat"]>;
  let editReplySpy: SpyInstance<
    Promise<Message<boolean>>,
    [reply: string | InteractionEditReplyOptions | MessagePayload],
    string
  >;

  const mockAuthService = provideMagickalMock(AuthService);
  const mockOverstatService = provideMagickalMock(OverstatService);

  let command: GetOverstatCommand;

  beforeAll(() => {
    command = new GetOverstatCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
      mockOverstatService,
    );

    basicInteraction = {
      options: {
        getUser: () => null,
      },
      user: { id: "discord command user id" },
      member: {
        id: "discord member id",
        roles: { cache: [{ id: "discord member id" }] },
      },
      editReply: jest.fn(),
      invisibleReply: jest.fn(),
    } as unknown as CustomInteraction;
  });

  beforeEach(() => {
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    editReplySpy.mockClear();
    getOverstatSpy = jest.spyOn(mockOverstatService, "getPlayerOverstat");
    getOverstatSpy.mockClear();
    jest
      .spyOn(mockAuthService, "can")
      .mockImplementation((actor, permission) =>
        Promise.resolve(
          permission === "scrim_admin" &&
            actor.roleIds.includes("discord admin id"),
        ),
      );
  });

  it("Should get overstat id for a normal member", async () => {
    getOverstatSpy.mockReturnValueOnce(Promise.resolve("overstat link"));
    await command.run(basicInteraction);
    expect(getOverstatSpy).toHaveBeenCalledWith({
      id: "discord command user id",
    });
    expect(editReplySpy).toHaveBeenCalledWith(
      "<@discord command user id>'s overstat is overstat link",
    );
  });

  it("Should get overstat for normal member if the user they send is themselves", async () => {
    const selfInteraction = {
      options: {
        getUser: () => ({
          id: "discord command user id",
          displayName: "display name",
        }),
      },
      user: { id: "discord command user id" },
      member: {
        id: "discord command user id",
        roles: { cache: [{ id: "discord command user id" }] },
      },
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
    } as unknown as CustomInteraction;

    editReplySpy = jest.spyOn(selfInteraction, "editReply");
    editReplySpy.mockClear();
    getOverstatSpy.mockReturnValueOnce(Promise.resolve("overstat link"));
    await command.run(selfInteraction);
    expect(getOverstatSpy).toHaveBeenCalledWith({
      displayName: "display name",
      id: "discord command user id",
    });
    expect(editReplySpy).toHaveBeenCalledWith(
      "<@discord command user id>'s overstat is overstat link",
    );
  });

  it("Should get overstat id to a member when admin using command", async () => {
    const adminInteraction = {
      options: {
        getUser: () => ({
          id: "discord getUser id",
          displayName: "display name",
        }),
      },
      user: { id: "discord command user id" },
      member: {
        id: "discord admin id",
        roles: { cache: [{ id: "discord admin id" }] },
      },
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
    } as unknown as CustomInteraction;

    editReplySpy = jest.spyOn(adminInteraction, "editReply");
    editReplySpy.mockClear();
    getOverstatSpy.mockReturnValueOnce(Promise.resolve("overstat link"));
    await command.run(adminInteraction);
    expect(getOverstatSpy).toHaveBeenCalledWith({
      id: "discord getUser id",
      displayName: "display name",
    });
    expect(editReplySpy).toHaveBeenCalledWith(
      "<@discord getUser id>'s overstat is overstat link",
    );
  });

  describe("Errors", () => {
    it("Should reply with an error if overstat service fails", async () => {
      getOverstatSpy.mockImplementationOnce(() => {
        throw Error("The database fell asleep");
      });

      await command.run(basicInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Could not fetch overstat. Error: The database fell asleep",
      );
    });

    it("Should reply with an error if normal member tries to get link of someone else", async () => {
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
      } as unknown as CustomInteraction;
      editReplySpy = jest.spyOn(memberInteraction, "editReply");
      editReplySpy.mockClear();
      await command.run(memberInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Admin permissions not found for this user. You may only run this command for yourself.",
      );
    });
  });
});
