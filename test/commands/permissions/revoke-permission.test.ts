import { CustomInteraction } from "../../../src/commands/interaction";
import { RevokePermissionCommand } from "../../../src/commands/permissions/revoke-permission";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";
import {
  AuthService,
  LastPermissionHolderError,
  UnauthorizedError,
} from "@vesa-gg/core";

describe("Revoke permission", () => {
  let interaction: CustomInteraction;
  const mockAuthService = provideMagickalMock(AuthService);
  let revokeSpy: jest.SpiedFunction<AuthService["revokePermission"]>;
  let command: RevokePermissionCommand;

  beforeAll(() => {
    command = new RevokePermissionCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
    );
  });

  beforeEach(() => {
    interaction = {
      member: { id: "admin id", displayName: "admin", roles: { cache: [] } },
      options: {
        getRole: () => ({ id: "discord role id", name: "Moderator" }),
        getString: () => "manage_permissions",
      },
      guild: { id: "discord guild id" },
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    } as unknown as CustomInteraction;
    revokeSpy = jest.spyOn(mockAuthService, "revokePermission");
    revokeSpy.mockReset();
  });

  it("requires manage_permissions to run", () => {
    expect(command.permission).toEqual("manage_permissions");
  });

  it("revokes the chosen permission from the role", async () => {
    revokeSpy.mockResolvedValueOnce(["db id"]);
    await command.run(interaction);
    expect(revokeSpy).toHaveBeenCalledWith(
      expect.anything(),
      ["discord role id"],
      "manage_permissions",
    );
    expect(interaction.followUp).toHaveBeenCalledWith(
      "<@&discord role id> no longer has manage_permissions",
    );
  });

  it("says so when the role didn't have it", async () => {
    revokeSpy.mockResolvedValueOnce([]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "<@&discord role id> didn't have manage_permissions",
    );
    expect(interaction.followUp).not.toHaveBeenCalled();
  });

  it("explains when the caller doesn't hold the permission", async () => {
    revokeSpy.mockRejectedValueOnce(
      new UnauthorizedError("manage_permissions"),
    );
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "You can only revoke permissions you have yourself, and you don't have manage_permissions",
    );
  });

  it("refuses to remove the last manage_permissions role", async () => {
    revokeSpy.mockRejectedValueOnce(
      new LastPermissionHolderError("manage_permissions"),
    );
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "<@&discord role id> is the last role with manage_permissions, so it has to keep it",
    );
  });

  it("replies with other errors", async () => {
    revokeSpy.mockRejectedValueOnce(Error("The database fell asleep"));
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "Error while revoking permission. Error: The database fell asleep",
    );
  });
});
