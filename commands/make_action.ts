import { BaseCommand, args } from "@adonisjs/core/ace";
import type { CommandOptions } from "@adonisjs/core/types/ace";

const STUBS_ROOT = new URL("../stubs", import.meta.url);

export default class MakeAction extends BaseCommand {
  static commandName = "make:action";
  static description = "Create a new action class";

  @args.string({ description: "Name of the action class" })
  declare name: string;

  static options: CommandOptions = {
    startApp: false,
  };

  async run() {
    const codemods = await this.createCodemods();

    await codemods.makeUsingStub(STUBS_ROOT.toString(), "make/action.stub", {
      name: this.name,
    });

    this.logger.success(
      `Created action: app/actions/${this.app.generators.createEntity(this.name).name}.ts`,
    );
  }
}
