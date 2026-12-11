import { AuthService, DB, OverstatService } from "@vesa-gg/core";

/**
 * Makes a mocked OverstatService's resolvePlayerOverstatLinks run core's real
 * logic, with "stored" links read from the mock's getPlayerOverstat. Tests
 * keep stubbing getPlayerOverstat (rejecting means no link stored) and get
 * the same validation and matching rules the bot gets in production.
 */
export const routeResolveThroughGetPlayerOverstat = (
  mockOverstatService: OverstatService,
) => {
  // A separate instance for parsing stored urls, so stubbing validateLinkUrl
  // only affects links given in the request.
  const parser = new OverstatService(
    undefined as unknown as DB,
    undefined as unknown as AuthService,
  );
  const fakeDb = {
    getPlayerFromDiscordId: async (discordId: string) => {
      let url: string;
      try {
        url = await mockOverstatService.getPlayerOverstat({
          id: discordId,
          displayName: "",
        });
      } catch {
        return undefined;
      }
      return { overstatId: parser.getPlayerId(url) };
    },
    insertPlayerIfNotExists: async () => ({ id: "player-db-id" }),
  } as unknown as DB;
  const real = new OverstatService(fakeDb, undefined as unknown as AuthService);
  // Let tests force a validation failure by stubbing the mock's validateLinkUrl.
  const realValidate = real.validateLinkUrl.bind(real);
  real.validateLinkUrl = (link: string) => {
    mockOverstatService.validateLinkUrl(link);
    return realValidate(link);
  };
  return jest
    .spyOn(mockOverstatService, "resolvePlayerOverstatLinks")
    .mockImplementation((players) => real.resolvePlayerOverstatLinks(players));
};
