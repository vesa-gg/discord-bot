import { Command } from "./command";
import { AddPrioCommand } from "./scrims/admin/prio/add-prio";
import { PingCommand } from "./utility/ping";
import { UserCommand } from "./utility/user";
import { ExpungePrioCommand } from "./scrims/admin/prio/expunge-prio";
import { GrantPermissionCommand } from "./permissions/grant-permission";
import { RevokePermissionCommand } from "./permissions/revoke-permission";
import { ListPermissionsCommand } from "./permissions/list-permissions";
import { CloseScrimCommand } from "./scrims/admin/scrim-crud/close-scrim";
import { CreateScrimCommand } from "./scrims/admin/scrim-crud/create-scrim";
import { GetSignupsCommand } from "./scrims/admin/scrim-crud/get-signups";
import { ComputeScrimCommand } from "./scrims/admin/scrim-crud/compute-scrim";
import { ChangeTeamNameCommand } from "./scrims/signup/change-team-name";
import { DropoutCommand } from "./scrims/signup/droput-scrims";
import { SignupCommand } from "./scrims/signup/sign-up";
import { SubPlayerCommand } from "./scrims/signup/sub-player";
import {
  authService,
  discordService,
  overstatService,
  prioService,
  rosterService,
  signupsService,
  scrimService,
  staticValueService,
  banService,
  leagueService,
  mmrService,
  alertService,
} from "../services";
import { LinkOverstatCommand } from "./overstat/link-overstat";
import { GetOverstatCommand } from "./overstat/get-overstat";
import { CurrentPositionCommand } from "./scrims/signup/current-position";
import { ScrimBanCommand } from "./scrims/admin/bans/scrim-ban";
import { ExpungeBanCommand } from "./scrims/admin/bans/expunge-ban";
import { LeagueSignupCommand } from "./league/league-signup";
import { GetUserCommand } from "./overstat/get-user";
import { LeagueSubRequestCommand } from "./league/sub-request";
import { RosterChangeCommand } from "./league/roster-change";
import { RoleAssignmentCommand } from "./league/admin/role-assign";

export const commonCommands: Command[] = [
  // test commands
  new PingCommand(alertService),
  new UserCommand(alertService),

  new GrantPermissionCommand(alertService, authService),
  new RevokePermissionCommand(alertService, authService),
  new ListPermissionsCommand(alertService, authService, discordService),

  new LinkOverstatCommand(alertService, overstatService),
  new GetOverstatCommand(alertService, overstatService),
  new GetUserCommand(alertService, authService, overstatService),
];

export const scrimCommands: Command[] = [
  new AddPrioCommand(alertService, authService, prioService),
  new ExpungePrioCommand(alertService, authService, prioService),

  new ScrimBanCommand(alertService, authService, signupsService),
  new ExpungeBanCommand(alertService, authService, banService),

  new CreateScrimCommand(
    alertService,
    authService,
    scrimService,
    staticValueService,
  ),
  new GetSignupsCommand(
    alertService,
    authService,
    signupsService,
    staticValueService,
    mmrService,
  ),
  new ComputeScrimCommand(
    alertService,
    authService,
    scrimService,
    discordService,
    overstatService,
  ),
  new CloseScrimCommand(alertService, authService, scrimService),

  new ChangeTeamNameCommand(alertService, rosterService),
  new DropoutCommand(alertService, rosterService),
  new SignupCommand(
    alertService,
    signupsService,
    prioService,
    scrimService,
    staticValueService,
  ),
  new SubPlayerCommand(alertService, rosterService, staticValueService),
  new CurrentPositionCommand(
    alertService,
    signupsService,
    staticValueService,
    scrimService,
  ),
];

export const leagueCommands: Command[] = [
  new LeagueSignupCommand(alertService),
  new LeagueSubRequestCommand(
    alertService,
    leagueService,
    staticValueService,
    discordService,
  ),
  new RosterChangeCommand(
    alertService,
    leagueService,
    staticValueService,
    discordService,
  ),
  new RoleAssignmentCommand(alertService, authService),
];

export const commands: Command[] = [
  ...commonCommands,
  ...scrimCommands,
  ...leagueCommands,
];
