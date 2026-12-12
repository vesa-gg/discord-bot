import { CustomInteraction } from "../../../src/commands/interaction";
import { ListPermissionsCommand } from "../../../src/commands/permissions/list-permissions";
import { AlertService } from "../../../src/services/alert";
import { DiscordService } from "../../../src/services/discord";
import { provideMagickalMock } from "../../mocks/magickal-mock";
import { AuthService, PERMISSIONS, RolePermission } from "@vesa-gg/core";

describe("List permissions", () => {
  let interaction: CustomInteraction;
  const mockAuthService = provideMagickalMock(AuthService);
  const mockDiscordService = provideMagickalMock(DiscordService);
  let listSpy: jest.SpiedFunction<AuthService["listRolePermissions"]>;
  let command: ListPermissionsCommand;

  const servers: Record<string, "scrim" | "league"> = {
    "1": "scrim",
    "2": "scrim",
    "3": "league",
  };

  beforeAll(() => {
    command = new ListPermissionsCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
      mockDiscordService,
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
    jest
      .spyOn(mockDiscordService, "findRoleServer")
      .mockImplementation((roleId) => servers[roleId] ?? null);
  });

  it("requires manage_permissions to run", () => {
    expect(command.permission).toEqual("manage_permissions");
  });

  it("lists each role with its permissions, grouped by server", async () => {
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
      {
        discordRoleId: "3",
        roleName: "Moderator",
        permission: "manage_signups",
      },
      { discordRoleId: "9", roleName: "Old Role", permission: "scrim_admin" },
    ]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      [
        "**Scrim server**",
        "Moderator: manage_signups",
        "Scrim Admin: manage_signups, scrim_admin",
        "",
        "**League server**",
        "Moderator: manage_signups",
        "",
        "**Not found in either server**",
        "Old Role (9): scrim_admin",
      ].join("\n"),
    );
    expect(interaction.followUp).not.toHaveBeenCalled();
  });

  it("says all permissions for a role that has every one", async () => {
    listSpy.mockResolvedValueOnce(
      PERMISSIONS.map((permission) => ({
        discordRoleId: "1",
        roleName: "Head of Tech",
        permission,
      })),
    );
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "**Scrim server**\nHead of Tech: all permissions",
    );
  });

  it("leaves out servers with no roles", async () => {
    listSpy.mockResolvedValueOnce([
      {
        discordRoleId: "3",
        roleName: "Moderator",
        permission: "manage_signups",
      },
    ]);
    await command.run(interaction);
    expect(interaction.editReply).toHaveBeenCalledWith(
      "**League server**\nModerator: manage_signups",
    );
  });

  it("splits a long list into messages under Discord's limit", async () => {
    const rows: RolePermission[] = Array.from({ length: 300 }, (_, i) => ({
      discordRoleId: `${i}`,
      roleName: `Some long staff role name ${i}`,
      permission: i % 2 ? "scrim_admin" : "manage_signups",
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
    expect(messages.join("\n")).toEqual(command.format(rows));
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
