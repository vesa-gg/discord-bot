import { toActor } from "../../utility/utility";
import { AdminCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { AuthService, RolePermission } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";

// Discord's message length limit.
const MAX_MESSAGE_LENGTH = 2000;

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
      const [first, ...rest] = this.toMessages(this.format(rows));
      await interaction.editReply(first);
      for (const message of rest) {
        await interaction.followUp({ content: message, ephemeral: true });
      }
    } catch (e) {
      await interaction.editReply("Error while listing permissions. " + e);
    }
  }

  // One line per permission with its roles' names. A role that exists on both
  // servers under the same name is listed once; IDs are left out to keep it
  // short (roles are named, not mentioned, as most belong to the other server).
  format(rows: RolePermission[]): string {
    if (rows.length === 0) {
      return "No roles grant any permissions";
    }
    const byPermission = new Map<string, Set<string>>();
    for (const row of rows) {
      const roles = byPermission.get(row.permission) ?? new Set<string>();
      roles.add(row.roleName);
      byPermission.set(row.permission, roles);
    }
    return [...byPermission.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([permission, roles]) =>
          `**${permission}**: ${[...roles].sort((a, b) => a.localeCompare(b)).join(", ")}`,
      )
      .join("\n");
  }

  // Splits text into messages under Discord's limit, breaking between lines.
  // A single line over the limit is cut where it overflows.
  toMessages(text: string): string[] {
    const messages: string[] = [];
    let current = "";
    for (const line of text.split("\n")) {
      const candidate = current ? `${current}\n${line}` : line;
      if (candidate.length <= MAX_MESSAGE_LENGTH) {
        current = candidate;
        continue;
      }
      if (current) {
        messages.push(current);
      }
      current = line;
      while (current.length > MAX_MESSAGE_LENGTH) {
        messages.push(current.slice(0, MAX_MESSAGE_LENGTH));
        current = current.slice(MAX_MESSAGE_LENGTH);
      }
    }
    messages.push(current);
    return messages;
  }
}
