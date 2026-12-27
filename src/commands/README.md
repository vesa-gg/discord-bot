# Commands

## How commands work

- All commands are imported and instantiated in index.ts, in one of three arrays: `commonCommands` (both servers), `scrimCommands` (scrim server) or `leagueCommands` (league server)
- Those arrays are used in
  - deploy-commands
    - use `npm run deploy-commands` to deploy the commands to discord so it can correctly prompt users for parameters
  - the main entry file
    - registers every command on the client. `events/interactionCreate.ts` then calls the matching command's `execute` method, which logs the interaction, checks permissions for admin commands, and calls `run`

## Adding a command

- Each command has its own file so create a new one in an intuitive place, create new directories if necessary
- Add your command to the right array in src/commands/index.ts (see above)
- Each command must extend the AdminCommand or MemberCommand class which provides some useful abstractions and methods to implement
- in your constructor
  - inject services you intend to use (alertService always comes first; admin commands also need authService)
  - call the super constructor with alertService, your name and description (admin commands pass authService and the required permission before the name)
  - add all the inputs necessary for your command by using the applicable parent methods or by adding new parent methods where necessary
    - required inputs must be added first
- in your run method you must reply within 3 seconds so discord doesn't trash your interaction
  - The admin command already replies for you since it has to do some db checks, so admin commands will just use editReply
  - for member commands if you're doing async work you should reply with a generic message saying "working on your request" or something of the like

admin command example:

```ts
import { AuthService } from "@vesa-gg/core";
import { AlertService } from "../../services/alert";
import { AdminCommand } from "../command";
import { CustomInteraction } from "../interaction";

export class NameOfYourCommand extends AdminCommand {
  inputNames = {
    user: "userinput",
    number: "numberinput",
    string: "stringinput",
  };

  constructor(
    alertService: AlertService,
    authService: AuthService,
    private service: ServiceToInject,
  ) {
    super(
      alertService,
      authService,
      "scrim_admin",
      "command-name",
      "command description",
    );
    // required inputs first
    this.addUserInput(this.inputNames.user, "Input a user", true);
    this.addNumberInput(this.inputNames.number, "Input a number", true);
    this.addStringInput(this.inputNames.string, "Input a string");
  }

  async run(interaction: CustomInteraction) {
    const user = interaction.options.getUser(this.inputNames.user, true);
    const number = interaction.options.getNumber(this.inputNames.number, true);
    // optional, so this can be null
    const text = interaction.options.getString(this.inputNames.string);

    await interaction.editReply("Got your command, working on it!");
    await this.service.someMethod(user.id, number, text);
    await interaction.editReply(
      "useful information about the work that was executed",
    );
  }
}
```
