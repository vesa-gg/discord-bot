import {
  GuildMember,
  InteractionEditReplyOptions,
  Message,
  MessagePayload,
} from "discord.js";
import SpyInstance = jest.SpyInstance;
import { CustomInteraction } from "../../../../src/commands/interaction";
import { CurrentPositionCommand } from "../../../../src/commands/scrims/signup/current-position";
import { GetSignupsHelper } from "../../../../src/commands/utility/get-signups";
import { AlertService } from "../../../../src/services/alert";
import { provideMagickalMock } from "../../../mocks/magickal-mock";
import {
  StaticValueService,
  ScrimType,
  ScrimSignup,
  Player,
  SignupService,
  ScrimService,
} from "@vesa-gg/core";

describe("Get current position", () => {
  let basicInteraction: CustomInteraction;
  let member: GuildMember;
  let editReplySpy: SpyInstance<
    Promise<Message<boolean>>,
    [options: string | InteractionEditReplyOptions | MessagePayload],
    string
  >;
  let getSignupsSpy: SpyInstance<
    Promise<{ mainList: ScrimSignup[]; waitList: ScrimSignup[] } | undefined>,
    [
      signupsService: SignupService,
      staticValueService: StaticValueService,
      interaction: CustomInteraction,
    ],
    string
  >;

  let command: CurrentPositionCommand;

  const mockSignpuService = provideMagickalMock(SignupService);
  const mockStaticValueService = provideMagickalMock(StaticValueService);
  const mockScrimService = provideMagickalMock(ScrimService);

  beforeAll(() => {
    member = {
      id: "theheuman-id",
    } as GuildMember;
    basicInteraction = {
      member,
      channelId: "forum thread id",
      invisibleReply: jest.fn(),
      editReply: jest.fn(),
      options: {
        getString: () => "team name",
      },
    } as unknown as CustomInteraction;
    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    getSignupsSpy = jest.spyOn(GetSignupsHelper, "getSignupsForChannel");
  });

  beforeEach(() => {
    editReplySpy.mockClear();
    getSignupsSpy.mockClear();
    jest.spyOn(mockScrimService, "getScrim").mockResolvedValue({
      id: "scrim-id",
      dateTime: new Date(),
      discordChannel: "forum thread id",
      active: true,
      scrimType: ScrimType.regular,
    });
    command = new CurrentPositionCommand(
      provideMagickalMock(AlertService),
      mockSignpuService,
      mockStaticValueService,
      mockScrimService,
    );
  });

  it("Should get position in queue", async () => {
    const teamWithNegativePrio: ScrimSignup = {
      players: [],
      signupPlayer: {
        discordId: "",
      } as Player,
      prio: { amount: -1, reasons: "Player1: Broke rules;" },
    } as unknown as ScrimSignup;
    const teamWithPositivePrio: ScrimSignup = {
      players: [],
      signupPlayer: {
        discordId: "",
      } as Player,
      prio: { amount: 1, reasons: "Player1: Broke rules;" },
    } as unknown as ScrimSignup;
    const teamWithPlayer: ScrimSignup = {
      teamName: "as player",
      signupPlayer: {
        discordId: "",
      } as Player,
      players: [
        { discordId: "theheuman-id", displayName: "TheHeuman" } as Player,
      ],
    } as unknown as ScrimSignup;
    const teamWithPlayerAsSignupPlayer: ScrimSignup = {
      teamName: "as coach",
      players: [],
      signupPlayer: {
        discordId: "theheuman-id",
        displayName: "TheHeuman",
      } as Player,
      prio: { amount: 1, reasons: "TheHeuman: Scrim pass" },
    } as unknown as ScrimSignup;

    getSignupsSpy.mockReturnValueOnce(
      Promise.resolve({
        mainList: [
          teamWithPositivePrio,
          teamWithPlayerAsSignupPlayer,
          teamWithPlayer,
        ],
        waitList: [teamWithNegativePrio],
      }),
    );
    await command.run(basicInteraction);
    expect(editReplySpy).toHaveBeenCalledWith(
      `__as coach__ at position: 2. Prio: 1. TheHeuman: Scrim pass\n` +
        `__as player__ at position: 3. Prio: 0. \n` +
        `There is 1 other team in this scrim with positive prio\n` +
        `There is 1 other team in this scrim with negative prio`,
    );
  });

  it("Should word positive and negative prio counts separately", async () => {
    const otherTeam = (amount: number): ScrimSignup =>
      ({
        players: [],
        signupPlayer: { discordId: "" } as Player,
        prio: { amount, reasons: "" },
      }) as unknown as ScrimSignup;
    const userTeam = {
      teamName: "as player",
      signupPlayer: { discordId: "" } as Player,
      players: [{ discordId: "theheuman-id" } as Player],
    } as unknown as ScrimSignup;

    getSignupsSpy.mockResolvedValueOnce({
      mainList: [otherTeam(1), otherTeam(1), userTeam],
      waitList: [otherTeam(-1)],
    });
    await command.run(basicInteraction);
    expect(editReplySpy).toHaveBeenCalledWith(
      `__as player__ at position: 3. Prio: 0. \n` +
        `There are 2 teams in this scrim with positive prio\n` +
        `There is 1 team in this scrim with negative prio`,
    );
  });

  it("Should get position in with no teams on positive or negative prio", async () => {
    const teamWithPlayer: ScrimSignup = {
      teamName: "as player",
      signupPlayer: {
        discordId: "",
      } as Player,
      players: [
        { discordId: "theheuman-id", displayName: "TheHeuman" } as Player,
      ],
    } as unknown as ScrimSignup;

    getSignupsSpy.mockReturnValueOnce(
      Promise.resolve({ mainList: [teamWithPlayer], waitList: [] }),
    );
    await command.run(basicInteraction);
    expect(editReplySpy).toHaveBeenCalledWith(
      `__as player__ at position: 1. Prio: 0. \n` +
        `There are 0 teams in this scrim with positive prio\n` +
        `There are 0 teams in this scrim with negative prio`,
    );
  });

  it("Should get position without prio info when prio type is off", async () => {
    jest.spyOn(mockScrimService, "getScrim").mockResolvedValueOnce({
      id: "scrim-id",
      dateTime: new Date(),
      discordChannel: "forum thread id",
      active: true,
      scrimType: ScrimType.tournament,
    });
    const teamWithNegativePrio: ScrimSignup = {
      players: [],
      signupPlayer: { discordId: "" } as Player,
      prio: { amount: -1, reasons: "Player1: Broke rules;" },
    } as unknown as ScrimSignup;
    const teamWithPlayer: ScrimSignup = {
      teamName: "as player",
      signupPlayer: { discordId: "" } as Player,
      players: [
        { discordId: "theheuman-id", displayName: "TheHeuman" } as Player,
      ],
      prio: { amount: 1, reasons: "TheHeuman: Scrim pass" },
    } as unknown as ScrimSignup;

    getSignupsSpy.mockReturnValueOnce(
      Promise.resolve({
        mainList: [teamWithPlayer],
        waitList: [teamWithNegativePrio],
      }),
    );
    await command.run(basicInteraction);
    expect(editReplySpy).toHaveBeenCalledWith(`__as player__ at position: 1`);
  });

  describe("errors", () => {
    it("Should not get position in queue because there was an error getting channel signups", async () => {
      getSignupsSpy.mockReturnValueOnce(Promise.resolve(undefined));
      await command.run(basicInteraction);
      expect(editReplySpy).not.toHaveBeenCalledWith(
        `Member not found on any team in this scrim`,
      );
      expect(editReplySpy).not.toHaveBeenCalledWith(
        `There are 0 teams with positive prio\n` +
          `There is 0 teams with negative prio`,
      );
    });

    it("Should not get position in queue because member not on any team", async () => {
      const teamWithPositivePrio: ScrimSignup = {
        players: [],
        signupPlayer: {
          discordId: "",
        } as Player,
      } as unknown as ScrimSignup;
      getSignupsSpy.mockReturnValueOnce(
        Promise.resolve({ mainList: [teamWithPositivePrio], waitList: [] }),
      );
      await command.run(basicInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        `Member not found on any team in this scrim`,
      );
    });
  });
});
