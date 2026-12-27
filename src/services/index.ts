import {
  NhostDb,
  RosterService,
  SignupService,
  ScrimService,
  OverstatService,
  PrioService,
  AuthService,
  StaticValueService,
  BanService,
  HuggingFaceService,
  LeagueService,
  LeagueSheetRepository,
  GoogleSheetsClient,
  ServiceAccountCredentials,
  LeagueDbRepository,
  MirrorLeagueRepository,
  MmrService,
} from "@vesa-gg/core";
import { DiscordService } from "./discord";
import { client } from "../Client";
import { AlertService } from "./alert";
import { appConfig } from "../config";
import { readFile } from "node:fs/promises";

// This file creates all the singleton services.
//
// @vesa-gg/core no longer exports a side-effecting `nhostDb` singleton (a
// library shouldn't reach into global config on import), so we instantiate
// it explicitly here with this app's own config.
const nhostDb = new NhostDb(
  appConfig.nhost.adminSecret,
  appConfig.nhost.region,
  appConfig.nhost.subdomain,
);

export const huggingFaceService = new HuggingFaceService(
  appConfig.huggingFaceToken,
);
export const staticValueService = new StaticValueService(nhostDb);

export const discordService = new DiscordService(client, staticValueService);
export const alertService = new AlertService(client, staticValueService);

export const authService = new AuthService(nhostDb);
export const overstatService = new OverstatService(nhostDb, authService);
export const banService = new BanService(nhostDb, authService);
export const scrimService = new ScrimService(
  nhostDb,
  overstatService,
  huggingFaceService,
  alertService,
  authService,
);
// Core's Sheets client takes credentials instead of reading a key file, so
// load the same service-account-key.json googleapis used to read. It's loaded
// on first use, so startup and tests don't need the file.
const sheetsClient = new GoogleSheetsClient(
  async () =>
    JSON.parse(
      await readFile("service-account-key.json", "utf8"),
    ) as ServiceAccountCredentials,
);
const leagueSheetRepository = new LeagueSheetRepository(nhostDb, sheetsClient);
const leagueDbRepository = new LeagueDbRepository(nhostDb, overstatService);
// Nhost first, the sheet as a backup (ADR-0012). The order matters: a request
// the first one refuses never reaches the second.
const mirrorLeagueRepository = new MirrorLeagueRepository(
  leagueDbRepository,
  leagueSheetRepository,
  alertService,
);
export const leagueService = new LeagueService(
  mirrorLeagueRepository,
  overstatService,
);
export const prioService = new PrioService(
  nhostDb,
  leagueService,
  alertService,
  authService,
);
export const signupsService = new SignupService(
  nhostDb,
  prioService,
  authService,
  discordService,
  banService,
  scrimService,
  alertService,
  staticValueService,
  appConfig.lobbySize,
);
export const rosterService = new RosterService(
  nhostDb,
  authService,
  discordService,
  banService,
  staticValueService,
  scrimService,
  signupsService,
  alertService,
);
export const mmrService = new MmrService(nhostDb, authService);
