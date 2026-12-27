import { Client } from "discord.js";
import { StaticValueService } from "@vesa-gg/core";
import { AlertService } from "../../src/services/alert";
import { provideMagickalMock } from "../mocks/magickal-mock";

jest.mock("../../src/config", () => ({
  appConfig: { discord: { guildId: { scrim: "scrim guild" } } },
}));

describe("Alert service", () => {
  const send = jest.fn();
  const channel = { isTextBased: () => true, send };
  const guild = { channels: { cache: new Map([["alerts", channel]]) } };
  const client = {
    guilds: { cache: new Map([["scrim guild", guild]]) },
  } as unknown as Client;
  const staticValues = provideMagickalMock(StaticValueService);
  const alertService = new AlertService(client, staticValues);

  beforeEach(() => {
    send.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
    staticValues.getAlertChannelId.mockResolvedValue("alerts");
    staticValues.getAlertPingUserId.mockResolvedValue("staff");
  });

  it("Should send a message that fits as it is", async () => {
    const message = "a".repeat(2000 - "<@staff> ".length);
    await alertService.error(message);
    expect(send).toHaveBeenCalledWith(`<@staff> ${message}`);
  });

  it("Should cut a message that's over Discord's limit, and log all of it", async () => {
    const message = "a".repeat(5000);
    await alertService.error(message);
    const sent = send.mock.calls[0][0] as string;
    expect(sent).toHaveLength(2000);
    expect(sent.startsWith("<@staff> aaa")).toBe(true);
    expect(sent.endsWith("(cut short, see the logs for the rest)")).toBe(true);
    expect(console.error).toHaveBeenCalledWith(message);
  });
});
