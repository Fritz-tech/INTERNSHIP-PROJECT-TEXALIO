import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  index,
  uniqueIndex,
  customType,
  jsonb,
  vector,
} from "drizzle-orm/pg-core";

const bytea = customType({
  dataType() {
    return "bytea";
  },
});

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  phone: text("phone"),
  username: text("username").unique(),
  about: text("about"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const blockedUser = pgTable(
  "blocked_user",
  {
    id: text("id").primaryKey(),
    blockerId: text("blocker_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("blocked_user_blocker_idx").on(table.blockerId),
    index("blocked_user_blocked_idx").on(table.blockedId),
    uniqueIndex("blocked_user_pair_idx").on(table.blockerId, table.blockedId),
  ],
);

export const archivedChat = pgTable(
  "archived_chat",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    channelCid: text("channel_cid").notNull(),
    archivedAt: timestamp("archived_at").defaultNow().notNull(),
  },
  (table) => [
    index("archived_chat_user_idx").on(table.userId),
    uniqueIndex("archived_chat_pair_idx").on(table.userId, table.channelCid),
  ],
);

export const userStatus = pgTable(
  "user_status",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    mediaType: text("media_type").notNull(), // 'text' | 'image' | 'video'
    textContent: text("text_content"),
    mediaUrl: text("media_url"),
    bgColor: text("bg_color"),
    musicTitle: text("music_title"),
    musicArtist: text("music_artist"),
    musicUrl: text("music_url"),
    durationHours: integer("duration_hours").default(24).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("user_status_user_idx").on(table.userId),
    index("user_status_expires_idx").on(table.expiresAt),
  ],
);

export const musicTrack = pgTable(
  "music_track",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    artist: text("artist").notNull(),
    sourceType: text("source_type").notNull(), // 'library' | 'online'
    audioUrl: text("audio_url").notNull(),
    coverUrl: text("cover_url"),
    durationSec: integer("duration_sec"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("music_track_user_idx").on(table.userId)],
);

export const chatReminder = pgTable(
  "chat_reminder",
  {
    id: text("id").primaryKey(),
    channelCid: text("channel_cid").notNull(),
    creatorId: text("creator_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reminderType: text("reminder_type").notNull(), // 'event' | 'book'
    title: text("title").notNull(),
    notes: text("notes"),
    remindAt: timestamp("remind_at").notNull(),
    completed: boolean("completed").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("chat_reminder_channel_idx").on(table.channelCid),
    index("chat_reminder_creator_idx").on(table.creatorId),
  ],
);

export const AI_EMBEDDING_DIMENSIONS = 768;

export const aiConversation = pgTable(
  "ai_conversation",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("ai_conversation_user_idx").on(table.userId, table.updatedAt)],
);

export const aiMessage = pgTable(
  "ai_message",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => aiConversation.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // 'user' | 'assistant'
    text: text("text").notNull(),
    mode: text("mode").notNull(),
    media: jsonb("media"),
    embedding: vector("embedding", { dimensions: AI_EMBEDDING_DIMENSIONS }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("ai_message_conversation_idx").on(table.conversationId, table.createdAt),
    index("ai_message_user_idx").on(table.userId),
  ],
);

export const mediaAsset = pgTable(
  "media_asset",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    filename: text("filename").notNull().unique(),
    mimeType: text("mime_type").notNull(), // supports video/mp4, image/png, image/jpeg, etc.
    sizeBytes: integer("size_bytes").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("media_asset_user_idx").on(table.userId),
    uniqueIndex("media_asset_filename_idx").on(table.filename),
  ],
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));
