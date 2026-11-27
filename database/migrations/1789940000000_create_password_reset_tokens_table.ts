import { BaseSchema } from "@adonisjs/lucid/schema";

export default class extends BaseSchema {
  protected tableName = "password_reset_tokens";

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.string("email", 254).notNullable().index();
      table.string("token", 255).notNullable().unique();
      table.timestamp("created_at").notNullable();
    });
  }

  async down() {
    this.schema.dropTable(this.tableName);
  }
}
