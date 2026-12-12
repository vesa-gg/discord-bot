import { toActor } from "../../utility/utility";
import { AdminCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { AuthService, PERMISSIONS, RolePermission } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";
import { DiscordService } from "../../services/discord";

// Discord's message length limit.
const MAX_MESSAGE_LENGTH = 2000;

const SERVER_HEADINGS = {
  scrim: "**Scrim server**",
  league: "**League server**",
  missing: "**Not found in either server**",
} as const;

export class ListPermissionsCommand extends AdminCommand {
  constructor(
    alertService: AlertService,
    authService: AuthService,
    private discordService: DiscordService,
  ) {
    super(
      alertService,
      authService,
      "manage_permissions",
      "list-permissions",
      "Shows every role that grants permissions, by server",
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

  // Roles grouped by server, one line per role with its permissions. Roles are
  // named, not mentioned, because a mention of the other server's role doesn't
  // render. A role holding every permission says "all permissions". Roles the bot can't find in either server show their ID so they
  // can be revoked.
  format(rows: RolePermission[]): string {
    if (rows.length === 0) {
      return "No roles grant any permissions";
    }
    const roles = new Map<string, { name: string; permissions: string[] }>();
    for (const row of rows) {
      const role = roles.get(row.discordRoleId) ?? {
        name: row.roleName,
        permissions: [],
      };
      role.permissions.push(row.permission);
      roles.set(row.discordRoleId, role);
    }

    const lines: Record<keyof typeof SERVER_HEADINGS, string[]> = {
      scrim: [],
      league: [],
      missing: [],
    };
    const sorted = [...roles.entries()].sort(([, a], [, b]) =>
      a.name.localeCompare(b.name),
    );
    for (const [roleId, role] of sorted) {
      const server = this.discordService.findRoleServer(roleId) ?? "missing";
      const name =
        server === "missing" ? `${role.name} (${roleId})` : role.name;
      const permissions = PERMISSIONS.every((permission) =>
        role.permissions.includes(permission),
      )
        ? "all permissions"
        : role.permissions.sort().join(", ");
      lines[server].push(`${name}: ${permissions}`);
    }

    return (Object.keys(SERVER_HEADINGS) as (keyof typeof SERVER_HEADINGS)[])
      .filter((server) => lines[server].length > 0)
      .map((server) => [SERVER_HEADINGS[server], ...lines[server]].join("\n"))
      .join("\n\n");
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
