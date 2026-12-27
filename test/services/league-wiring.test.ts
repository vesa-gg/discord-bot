import {
  LeagueDbRepository,
  LeagueSeasonRecord,
  LeagueSheetRepository,
  OverstatService,
} from "@vesa-gg/core";
import { alertService, leagueService } from "../../src/services";

jest.mock("../../src/Client", () => ({ client: {} }));
jest.mock("../../src/config", () => ({
  appConfig: {
    lobbySize: 20,
    nhost: { adminSecret: "secret", region: "region", subdomain: "subdomain" },
    huggingFaceToken: "token",
    discord: { guildId: { scrim: "scrim", league: "league" } },
  },
}));

// The order the two repositories are passed in is the whole feature (ADR-0012),
// so this runs the real services with only their reads and writes mocked.
describe("League request saving order", () => {
  const playerOut = { name: "Out", discordId: "1" };
  const playerIn = { name: "In", discordId: "2" };
  const requester = { id: "1", displayName: "Out" };
  const nhostResult = { rowNumber: null, url: null, tabName: null };
  const sheetResult = { rowNumber: 3, url: "sheet url", tabName: "tab" };

  let calls: string[];
  let alertSpy: jest.SpiedFunction<typeof alertService.error>;

  const requests = [
    {
      name: "sub request",
      write: "writeSubRequest" as const,
      send: () =>
        leagueService.subRequest(
          "Division4",
          "Dude Cube",
          "PlacementDay1",
          playerOut,
          playerIn,
          "None",
          requester,
          "",
        ),
    },
    {
      name: "roster change",
      write: "writeRosterChange" as const,
      send: () =>
        leagueService.rosterChange(
          "Division4",
          "Dude Cube",
          playerOut,
          playerIn,
          requester,
          "",
        ),
    },
  ];

  beforeEach(() => {
    jest.restoreAllMocks();
    calls = [];
    jest
      .spyOn(LeagueDbRepository.prototype, "findRequestSeason")
      .mockResolvedValue({ id: "season" } as LeagueSeasonRecord);
    jest
      .spyOn(OverstatService.prototype, "resolvePlayerOverstatLinks")
      .mockImplementation(async (players) => players);
    alertSpy = jest.spyOn(alertService, "error").mockResolvedValue();
  });

  describe.each(requests)("$name", ({ write, send }) => {
    const mockNhost = (error?: Error) =>
      jest
        .spyOn(LeagueDbRepository.prototype, write)
        .mockImplementation(async () => {
          calls.push("nhost");
          if (error) throw error;
          return nhostResult;
        });
    const mockSheet = (error?: Error) =>
      jest
        .spyOn(LeagueSheetRepository.prototype, write)
        .mockImplementation(async () => {
          calls.push("sheet");
          if (error) throw error;
          return sheetResult;
        });

    it("Should save to Nhost, then the sheet", async () => {
      mockNhost();
      mockSheet();
      const result = await send();
      expect(calls).toEqual(["nhost", "sheet"]);
      expect(result.sheetUrl).toBeNull();
      expect(alertSpy).not.toHaveBeenCalled();
    });

    it("Should not write to the sheet when Nhost refuses", async () => {
      mockNhost(new Error("Nhost refused"));
      mockSheet();
      await expect(send()).rejects.toThrow("Nhost refused");
      expect(calls).toEqual(["nhost"]);
    });

    it("Should keep the request and send an alert when the sheet fails", async () => {
      mockNhost();
      mockSheet(new Error("Sheet failed"));
      await expect(send()).resolves.toMatchObject({ playerOut, playerIn });
      expect(alertSpy).toHaveBeenCalledWith(
        expect.stringContaining("Sheet failed"),
      );
    });
  });
});
