import {
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  Message,
  MessagePayload,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { CustomInteraction } from "../../../../../src/commands/interaction";
import { AddAdminRoleCommand } from "../../../../../src/commands/scrims/admin/roles/add-admin-role";
import { AlertService } from "../../../../../src/services/alert";
import { provideMagickalMock } from "../../../../mocks/magickal-mock";
import { AuthService, DiscordRole, Permission } from "@vesa-gg/core";

describe("Add admin role", () => {
  let basicInteraction: CustomInteraction;

  let addAdminRoleSpy: SpyInstance<
    Promise<string[]>,
    [
      roles: (DiscordRole & { guildId?: string | null })[],
      permission: Permission,
    ],
    string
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

  let command: AddAdminRoleCommand;

  beforeAll(() => {
    command = new AddAdminRoleCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
    );

    basicInteraction = {
      options: {
        getRole: () => ({
          id: "discord role id",
          name: "VESA Admin",
        }),
      },
      guild: { id: "discord guild id" },
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    } as unknown as CustomInteraction;

    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    editReplySpy.mockClear();
    followUpSpy = jest.spyOn(basicInteraction, "followUp");
    followUpSpy.mockClear();
    addAdminRoleSpy = jest.spyOn(mockAuthService, "grantPermission");
    addAdminRoleSpy.mockClear();
  });

  it("Should add admin role", async () => {
    addAdminRoleSpy.mockReturnValueOnce(Promise.resolve(["db id"]));
    await command.run(basicInteraction);
    expect(addAdminRoleSpy).toHaveBeenCalledWith(
      [
        {
          discordRoleId: "discord role id",
          roleName: "VESA Admin",
          guildId: "discord guild id",
        },
      ],
      "scrim_admin",
    );
    expect(followUpSpy).toHaveBeenCalledWith(
      "Scrim bot admin role <@&discord role id> added",
    );
  });

  it("Should reply with an error if auth service fails", async () => {
    addAdminRoleSpy.mockImplementationOnce(() => {
      throw Error("The database fell asleep");
    });

    await command.run(basicInteraction);
    expect(editReplySpy).toHaveBeenCalledWith(
      "Error while adding admin role. Error: The database fell asleep",
    );
  });
});
