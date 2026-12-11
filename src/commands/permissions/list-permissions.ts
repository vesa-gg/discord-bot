import { toActor } from "../../utility/utility";
import { AdminCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { AuthService, RolePermission } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";

export class ListPermissionsCommand extends AdminCommand {
  constructor(alertService: AlertService, authService: AuthService) {
    super(
      alertService,
      authService,
      "manage_permissions",
      "list-permissions",
      "Shows which roles grant each permission",
    );
  }

  async run(interaction: CustomInteraction) {
    try {
      const rows = await this.authService.listRolePermissions(
        toActor(interaction),
      );
      await interaction.editReply(this.format(rows));
    } catch (e) {
      await interaction.editReply("Error while listing permissions. " + e);
    }
  }

  // One line per permission, listing its roles. Roles are shown by name, not
  // mentioned, because most belong to the other server.
  format(rows: RolePermission[]): string {
    if (rows.length === 0) {
      return "No roles grant any permissions";
    }
    const byPermission = new Map<string, string[]>();
    for (const row of rows) {
      const roles = byPermission.get(row.permission) ?? [];
      roles.push(`${row.roleName} (${row.discordRoleId})`);
      byPermission.set(row.permission, roles);
    }
    return [...byPermission.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([permission, roles]) => `**${permission}**: ${roles.join(", ")}`)
      .join("\n");
  }
}
