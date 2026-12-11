import { CustomInteraction } from "../../../src/commands/interaction";
import { ListPermissionsCommand } from "../../../src/commands/permissions/list-permissions";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";
import { AuthService } from "@vesa-gg/core";

describe("List permissions", () => {
  let interaction: CustomInteraction;
  const mockAuthService = provideMagickalMock(AuthService);
  let listSpy: jest.SpiedFunction<AuthService["listRolePermissions"]>;
  let command: ListPermissionsCommand;

  beforeAll(() => {
    command = new ListPermissionsCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
    );
  });

  beforeEach(() => {
    interaction = {
      member: { id: "admin id", displayName: "admin", roles: { cache: [] } },
      options: {},
      editReply: jest.fn(),
    } as unknown as CustomInteraction;
    listSpy = jest.spyOn(mockAuthService, "listRolePermissions");
    listSpy.mockReset();
  });

  it("requires manage_permissions to run", () => {
    expect(command.permission).toEqual("manage_permissions");
  });

  it("lists roles under each permission", async () => {
    listSpy.mockResolvedValueOnce([
      {
        discordRoleId: "2",
        roleName: "Moderator",
        permission: "manage_signups",
      },
      {
        discordRoleId: "1",
        roleName: "Scrim Admin",
        permission: "scrim_admin",
      },
      {
        discordRoleId: "1",
        roleName: "Scrim Admin",
        permission: "manage_signups",
      },
    ]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "**manage_signups**: Moderator (2), Scrim Admin (1)\n**scrim_admin**: Scrim Admin (1)",
    );
  });

  it("says when nothing is mapped", async () => {
    listSpy.mockResolvedValueOnce([]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "No roles grant any permissions",
    );
  });
});
