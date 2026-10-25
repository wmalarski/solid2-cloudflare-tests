import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const user = sqliteTable("user", {
  createdAt: integer("created_at", { mode: "timestamp" })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .$defaultFn(() => false)
    .notNull(),
  id: text("id").primaryKey(),
  image: text("image"),
  name: text("name").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const session = sqliteTable(
  "session",
  {
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    id: text("id").primaryKey(),
    ipAddress: text("ip_address"),
    token: text("token").notNull().unique(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = sqliteTable(
  "account",
  {
    accessToken: text("access_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp",
    }),
    accountId: text("account_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    id: text("id").primaryKey(),
    idToken: text("id_token"),
    password: text("password"),
    providerId: text("provider_id").notNull(),
    refreshToken: text("refresh_token"),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp",
    }),
    scope: text("scope"),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(
      () => /* @__PURE__ */ new Date(),
    ),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(
      () => /* @__PURE__ */ new Date(),
    ),
    value: text("value").notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const task = sqliteTable(
  "task",
  {
    createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(
      () => /* @__PURE__ */ new Date(),
    ),
    doneAt: integer("done_at", { mode: "timestamp" }),
    id: text("id").primaryKey(),
    note: text("note"),
    preview: text("preview"),
    // SQLite can only add a NOT NULL column with a constant default, so the
    // migration defaults it to 0 and backfills random values; app inserts get a
    // random value from $defaultFn instead of the SQL default.
    randomValue: real("random_value")
      .$defaultFn(() => Math.random())
      .notNull(),
    rate: real("rate"),
    status: text("status").notNull(),
    releaseDate: integer("release_date", { mode: "timestamp" }),
    title: text("title").notNull(),
    spotifyId: text("spotify_id").notNull(),
    spotifyArtists: text("spotify_artists").notNull(),
    spotifyUri: text("spotify_uri").default("").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(
      () => /* @__PURE__ */ new Date(),
    ),
    url: text("url"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("task_user_status_idx").on(table.userId, table.status),
    index("task_user_created_at_idx").on(table.userId, table.createdAt),
    uniqueIndex("task_user_spotify_unique").on(table.userId, table.spotifyId),
  ],
);

export const schema = {
  account,
  task,
  session,
  user,
  verification,
};
