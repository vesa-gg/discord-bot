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
      followUp: jest.fn(),
    } as unknown as CustomInteraction;
    listSpy = jest.spyOn(mockAuthService, "listRolePermissions");
    listSpy.mockReset();
  });

  it("requires manage_permissions to run", () => {
    expect(command.permission).toEqual("manage_permissions");
  });

  it("lists each role name once under each permission", async () => {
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
      // Same role on the league server
      {
        discordRoleId: "3",
        roleName: "Moderator",
        permission: "manage_signups",
      },
    ]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "**manage_signups**: Moderator, Scrim Admin\n**scrim_admin**: Scrim Admin",
    );
    expect(interaction.followUp).not.toHaveBeenCalled();
  });

  it("splits a long list into messages under Discord's limit", async () => {
    const rows = Array.from({ length: 300 }, (_, i) => ({
      discordRoleId: `${i}`,
      roleName: `Some long staff role name ${i}`,
      permission: (i % 2 ? "scrim_admin" : "manage_signups") as
        | "scrim_admin"
        | "manage_signups",
    }));
    listSpy.mockResolvedValueOnce(rows);
    await command.run(interaction);
    const editReply = interaction.editReply as jest.Mock;
    const followUp = interaction.followUp as jest.Mock;
    const messages: string[] = [
      editReply.mock.calls[0][0],
      ...followUp.mock.calls.map((call) => call[0].content),
    ];
    expect(messages.length).toBeGreaterThan(1);
    for (const message of messages) {
      expect(message.length).toBeLessThanOrEqual(2000);
    }
    expect(messages.join("")).toEqual(command.format(rows).replace("\n", ""));
    expect(followUp).toHaveBeenCalledWith(
      expect.objectContaining({ ephemeral: true }),
    );
  });

  it("breaks between lines when it can", () => {
    const line = "x".repeat(1500);
    expect(command.toMessages(`${line}\n${line}`)).toEqual([line, line]);
  });

  it("says when nothing is mapped", async () => {
    listSpy.mockResolvedValueOnce([]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "No roles grant any permissions",
    );
  });
});
