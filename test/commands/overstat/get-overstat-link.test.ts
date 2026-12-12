import { CustomInteraction } from "../../../src/commands/interaction";
import { GetOverstatCommand } from "../../../src/commands/overstat/get-overstat";
import { OverstatService, UnauthorizedError } from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";

// Who may look up whom is decided in core (OverstatService.getOverstatLink);
// these tests cover what the command passes in and how it reports it.
describe("Get overstat", () => {
  const mockOverstatService = provideMagickalMock(OverstatService);
  let getOverstatSpy: jest.SpiedFunction<OverstatService["getOverstatLink"]>;
  let command: GetOverstatCommand;

  const caller = {
    id: "discord command user id",
    displayName: "caller",
    roles: { cache: [{ id: "member role" }] },
  };
  const otherPlayer = { id: "other player id", displayName: "other" };

  const interactionWith = (player: typeof otherPlayer | null) =>
    ({
      options: { getUser: () => player },
      user: { id: caller.id },
      member: caller,
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
    }) as unknown as CustomInteraction;

  beforeAll(() => {
    command = new GetOverstatCommand(
      provideMagickalMock(AlertService),
      mockOverstatService,
    );
  });

  beforeEach(() => {
    getOverstatSpy = jest.spyOn(mockOverstatService, "getOverstatLink");
    getOverstatSpy.mockReset();
  });

  it("Should get the caller's own overstat when no player is given", async () => {
    getOverstatSpy.mockResolvedValueOnce({
      player: { id: caller.id, displayName: "caller" },
      link: "overstat link",
    });
    const interaction = interactionWith(null);

    await command.run(interaction);

    expect(getOverstatSpy).toHaveBeenCalledWith(
      { id: caller.id, displayName: "caller", roleIds: ["member role"] },
      null,
    );
    expect(interaction.editReply).toHaveBeenCalledWith(
      "<@discord command user id>'s overstat is overstat link",
    );
  });

  it("Should pass another player through to core", async () => {
    getOverstatSpy.mockResolvedValueOnce({
      player: otherPlayer,
      link: "overstat link",
    });
    const interaction = interactionWith(otherPlayer);

    await command.run(interaction);

    expect(getOverstatSpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: caller.id }),
      otherPlayer,
    );
    expect(interaction.editReply).toHaveBeenCalledWith(
      "<@other player id>'s overstat is overstat link",
    );
  });

  describe("Errors", () => {
    it("Should explain when core says the caller can't look up someone else", async () => {
      getOverstatSpy.mockRejectedValueOnce(
        new UnauthorizedError("manage_player_links"),
      );
      const interaction = interactionWith(otherPlayer);

      await command.run(interaction);

      expect(interaction.editReply).toHaveBeenCalledWith(
        "You need the manage_player_links permission to run this for another player. You may only run this command for yourself.",
      );
    });

    it("Should reply with an error if overstat service fails", async () => {
      getOverstatSpy.mockRejectedValueOnce(Error("The database fell asleep"));
      const interaction = interactionWith(null);

      await command.run(interaction);

      expect(interaction.editReply).toHaveBeenCalledWith(
        "Could not fetch overstat. Error: The database fell asleep",
      );
    });
  });
});
