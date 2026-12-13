import configJson from "../config.json";

export interface AppConfig {
  lobbySize: number;
  discord: {
    token: string;
    clientId: string;
    guildId: {
      scrim: string;
      league: string;
    };
  };
  nhost: { adminSecret: string; subdomain: string; region: string };
  huggingFaceToken: string;
  // Base URL of the VESA website, e.g. https://vesa.gg. Optional: the
  // league-signup command falls back to https://vesa.gg
  websiteUrl?: string;
}

export interface ConfigFile {
  prod: AppConfig;
  dev: AppConfig;
}

const configFile = configJson as ConfigFile;
export const appConfig: AppConfig =
  process.env.NODE_ENV === "prod" ? configFile.prod : configFile.dev;
