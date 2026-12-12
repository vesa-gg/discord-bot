import { PERMISSIONS } from "@vesa-gg/core";

// Every permission core knows, as slash command choices.
export const permissionChoices: Record<string, string> = Object.fromEntries(
  PERMISSIONS.map((permission) => [permission, permission]),
);
