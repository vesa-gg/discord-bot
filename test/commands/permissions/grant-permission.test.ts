import { CustomInteraction } from "../../../src/commands/interaction";
import { GrantPermissionCommand } from "../../../src/commands/permissions/grant-permission";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";
import { AuthService, UnauthorizedError } from "@vesa-gg/core";

describe("Grant permission", () => {
  let interaction: CustomInteraction;
  let permission: string;
  const mockAuthService = provideMagickalMock(AuthService);
  let grantSpy: jest.SpiedFunction<AuthService["grantPermission"]>;
  let command: GrantPermissionCommand;

  beforeAll(() => {
    command = new GrantPermissionCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
    );
  });

  beforeEach(() => {
    permission = "manage_signups";
    interaction = {
      member: { id: "admin id", displayName: "admin", roles: { cache: [] } },
      options: {
        getRole: () => ({ id: "discord role id", name: "Lobby Host" }),
        getString: () => permission,
      },
      guild: { id: "discord guild id" },
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    } as unknown as CustomInteraction;
    grantSpy = jest.spyOn(mockAuthService, "grantPermission");
    grantSpy.mockReset();
  });

  it("requires manage_permissions to run", () => {
    expect(command.permission).toEqual("manage_permissions");
  });

  it("grants the chosen permission to the role", async () => {
    grantSpy.mockResolvedValueOnce(["db id"]);
    await command.run(interaction);
    expect(grantSpy).toHaveBeenCalledWith(
      expect.anything(),
      [
        {
          discordRoleId: "discord role id",
          roleName: "Lobby Host",
          guildId: "discord guild id",
        },
      ],
      "manage_signups",
    );
    expect(interaction.followUp).toHaveBeenCalledWith(
      "<@&discord role id> now has manage_signups",
    );
  });

  it("rejects an unknown permission without calling core", async () => {
    permission = "superuser";
    await command.run(interaction);
    expect(grantSpy).not.toHaveBeenCalled();
    expect(interaction.editReply).toHaveBeenCalledWith(
      "Unknown permission superuser",
    );
  });

  it("explains when the caller doesn't hold the permission", async () => {
    grantSpy.mockRejectedValueOnce(new UnauthorizedError("manage_signups"));
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "You can only grant permissions you have yourself, and you don't have manage_signups",
    );
  });

  it("replies with other errors", async () => {
    grantSpy.mockRejectedValueOnce(Error("The database fell asleep"));
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "Error while granting permission. Error: The database fell asleep",
    );
  });
});
