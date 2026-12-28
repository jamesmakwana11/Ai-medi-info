import { pgTable, serial, integer, varchar, jsonb, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const userDataTable = pgTable(
  "user_data",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    dataKey: varchar("data_key", { length: 150 }).notNull(),
    dataValue: jsonb("data_value").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userKeyIdx: uniqueIndex("user_data_user_key_idx").on(table.userId, table.dataKey),
  }),
);

export type UserData = typeof userDataTable.$inferSelect;
