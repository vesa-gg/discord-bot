import { CustomInteraction } from "../../../src/commands/interaction";
import { LinkOverstatCommand } from "../../../src/commands/overstat/link-overstat";
import { OverstatService, UnauthorizedError } from "@vesa-gg/core";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";

// Who may link whom is decided in core (OverstatService.linkOverstat); these
// tests cover what the command passes in and how it reports the outcome.
describe("Link overstat", () => {
  const mockOverstatService = provideMagickalMock(OverstatService);
  let linkOverstatSpy: jest.SpiedFunction<OverstatService["linkOverstat"]>;
  let command: LinkOverstatCommand;

  const caller = {
    id: "discord command user id",
    displayName: "caller",
    roles: { cache: [{ id: "member role" }] },
  };
  const otherPlayer = { id: "other player id", displayName: "other" };

  const interactionWith = (player: typeof otherPlayer | null) =>
    ({
      options: {
        getUser: () => player,
        getString: () => "overstat link",
      },
      user: { id: caller.id },
      member: caller,
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      followUp: jest.fn(),
      deleteReply: jest.fn(),
    }) as unknown as CustomInteraction;

  beforeAll(() => {
    command = new LinkOverstatCommand(
      provideMagickalMock(AlertService),
      mockOverstatService,
    );
  });

  beforeEach(() => {
    linkOverstatSpy = jest.spyOn(mockOverstatService, "linkOverstat");
    linkOverstatSpy.mockReset();
  });

  it("Should link the caller's own overstat when no player is given", async () => {
    linkOverstatSpy.mockResolvedValueOnce({
      id: caller.id,
      displayName: caller.displayName,
    });
    const interaction = interactionWith(null);

    await command.run(interaction);

    expect(linkOverstatSpy).toHaveBeenCalledWith(
      { id: caller.id, displayName: "caller", roleIds: ["member role"] },
      "overstat link",
      null,
    );
    expect(interaction.followUp).toHaveBeenCalledWith(
      "<@discord command user id>'s overstat set to overstat link",
    );
  });

  it("Should pass another player through to core and report who was linked", async () => {
    linkOverstatSpy.mockResolvedValueOnce(otherPlayer);
    const interaction = interactionWith(otherPlayer);

    await command.run(interaction);

    expect(linkOverstatSpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: caller.id }),
      "overstat link",
      otherPlayer,
    );
    expect(interaction.followUp).toHaveBeenCalledWith(
      "<@other player id>'s overstat set to overstat link",
    );
  });

  describe("Errors", () => {
    it("Should explain when core says the caller can't link someone else", async () => {
      linkOverstatSpy.mockRejectedValueOnce(
        new UnauthorizedError("manage_player_links"),
      );
      const interaction = interactionWith(otherPlayer);

      await command.run(interaction);

      expect(interaction.editReply).toHaveBeenCalledWith(
        "You need the manage_player_links permission to run this for another player. You may only run this command for yourself.",
      );
    });

    it("Should reply with an error if overstat service fails", async () => {
      linkOverstatSpy.mockRejectedValueOnce(Error("The database fell asleep"));
      const interaction = interactionWith(null);

      await command.run(interaction);

      expect(interaction.editReply).toHaveBeenCalledWith(
        "Overstat not linked. Error: The database fell asleep",
      );
    });
  });
});
