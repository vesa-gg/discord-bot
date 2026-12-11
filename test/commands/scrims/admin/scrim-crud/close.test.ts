import {
  GuildMember,
  InteractionEditReplyOptions,
  Message,
  MessagePayload,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { CustomInteraction } from "../../../../../src/commands/interaction";
import { CloseScrimCommand } from "../../../../../src/commands/scrims/admin/scrim-crud/close-scrim";
import { AlertService } from "../../../../../src/services/alert";
import { provideMagickalMock } from "../../../../mocks/magickal-mock";
import { AuthService, ScrimService } from "@vesa-gg/core";

describe("Close scrim", () => {
  let basicInteraction: CustomInteraction;
  let member: GuildMember;
  let editReplySpy: SpyInstance<
    Promise<Message<boolean>>,
    [options: string | InteractionEditReplyOptions | MessagePayload],
    string
  >;
  let signupCloseScrimSpy: jest.SpiedFunction<ScrimService["closeScrim"]>;
  const channelDeletedSpy = jest.fn();

  let command: CloseScrimCommand;

  const mockScrimService = provideMagickalMock(ScrimService);

  beforeAll(() => {
    member = {
      roles: { cache: [] },
      user: {
        username: "TheHeuman",
      },
    } as unknown as GuildMember;
    basicInteraction = {
      channel: {
        delete: channelDeletedSpy,
        id: "forum thread id",
      },
      reply: jest.fn(),
      editReply: jest.fn(),
      member,
    } as unknown as CustomInteraction;
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    signupCloseScrimSpy = jest.spyOn(mockScrimService, "closeScrim");
    signupCloseScrimSpy.mockImplementation(() => {
      return Promise.resolve();
    });
  });

  beforeEach(() => {
    editReplySpy.mockClear();
    signupCloseScrimSpy.mockClear();
    channelDeletedSpy.mockClear();
    command = new CloseScrimCommand(
      provideMagickalMock(AlertService),
      provideMagickalMock(AuthService),
      mockScrimService,
    );
  });

  it("Should close scrim", async () => {
    jest.useFakeTimers();
    await command.run(basicInteraction);
    expect(signupCloseScrimSpy).toHaveBeenCalledWith(
      expect.anything(),
      "forum thread id",
    );
    expect(editReplySpy).toHaveBeenCalledWith(
      "Scrim closed. Deleting this channel in 5 seconds",
    );
    jest.runAllTimers();
    expect(channelDeletedSpy).toHaveBeenCalledWith("Scrim closed by TheHeuman");
    jest.useRealTimers();
  });

  describe("errors", () => {
    it("should not close scrim because the channel provided is null", async () => {
      const badInteraction = {
        channel: null,
        editReply: jest.fn(),
      } as unknown as CustomInteraction;
      editReplySpy = jest.spyOn(badInteraction, "editReply");
      await command.run(badInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Scrim not closed. Could not get channel this command was sent in. null",
      );
      expect(signupCloseScrimSpy).not.toHaveBeenCalled();
      expect(channelDeletedSpy).not.toHaveBeenCalled();
    });

    it("should not close scrim because the channel provided is not a valid scrim", async () => {
      signupCloseScrimSpy.mockImplementation(() => {
        throw Error("No scrim found for that channel");
      });

      editReplySpy = jest.spyOn(basicInteraction, "editReply");
      await command.run(basicInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "Scrim not closed. Error: No scrim found for that channel",
      );
      expect(channelDeletedSpy).not.toHaveBeenCalled();
    });
  });
});
