import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { MemberCommand } from "../command";
import { CustomInteraction } from "../interaction";
import { AlertService } from "../../services/alert";
import { appConfig } from "../../config";

// League signups (and their application forms) live on the website, so the
// bot only points teams there instead of taking the signup in Discord.
const DEFAULT_WEBSITE_URL = "https://vesa.gg";

export class LeagueSignupCommand extends MemberCommand {
  constructor(alertService: AlertService) {
    super(
      alertService,
      "league-signup",
      "Sign up for the league on the website",
    );
  }

  static SIGNUP_URL(websiteUrl: string): string {
    return `${websiteUrl.replace(/\/+$/, "")}/league/signup`;
  }

  async run(interaction: CustomInteraction) {
    const signupUrl = LeagueSignupCommand.SIGNUP_URL(
      appConfig.websiteUrl || DEFAULT_WEBSITE_URL,
    );
    const button = new ButtonBuilder()
      .setLabel("Sign up on the website")
      .setStyle(ButtonStyle.Link)
      .setURL(signupUrl);
    await interaction.reply({
      content: `League signups are on the website: ${signupUrl}\nOne player signs up the whole team there.`,
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)],
      ephemeral: true,
    });
  }
}
