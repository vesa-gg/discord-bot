import { ButtonStyle, ComponentType } from "discord.js";
import { CustomInteraction } from "../../../src/commands/interaction";
import { LeagueSignupCommand } from "../../../src/commands/league/league-signup";
import { AlertService } from "../../../src/services/alert";
import { provideMagickalMock } from "../../mocks/magickal-mock";

const mockConfig = { websiteUrl: "https://dev.vesa.gg/" };
jest.mock("../../../src/config", () => ({
  get appConfig() {
    return mockConfig;
  },
}));

// Signups happen on the website; the command only links there.
describe("League signup", () => {
  const command = new LeagueSignupCommand(provideMagickalMock(AlertService));
  let interaction: CustomInteraction;

  beforeEach(() => {
    mockConfig.websiteUrl = "https://dev.vesa.gg/";
    interaction = {
      reply: jest.fn(),
    } as unknown as CustomInteraction;
  });

  const replyOf = () =>
    (interaction.reply as jest.Mock).mock.calls[0][0] as {
      content: string;
      ephemeral: boolean;
      components: { toJSON: () => { components: object[] } }[];
    };

  it("Should take no inputs", () => {
    expect(command.toJSON().options ?? []).toEqual([]);
  });

  it("Should reply privately with a link to the website signup page", async () => {
    await command.run(interaction);
    const reply = replyOf();
    expect(reply.ephemeral).toBe(true);
    expect(reply.content).toContain("https://dev.vesa.gg/league/signup");
    expect(reply.components[0].toJSON().components).toEqual([
      {
        type: ComponentType.Button,
        style: ButtonStyle.Link,
        label: "Sign up on the website",
        url: "https://dev.vesa.gg/league/signup",
      },
    ]);
  });

  it("Should fall back to vesa.gg when the website url isn't configured", async () => {
    mockConfig.websiteUrl = "";
    await command.run(interaction);
    expect(replyOf().content).toContain("https://vesa.gg/league/signup");
  });
});
