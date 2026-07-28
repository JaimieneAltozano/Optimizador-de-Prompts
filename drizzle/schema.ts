import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Sesión de trabajo: agrupa todas las versiones de un prompt durante una sesión
export const promptSessions = mysqlTable("prompt_sessions", {
  id: int("id").autoincrement().primaryKey(),
  sessionKey: varchar("sessionKey", { length: 64 }).notNull().unique(),
  userId: int("userId"),
  title: varchar("title", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// Versión individual de un prompt dentro de una sesión
export const promptVersions = mysqlTable("prompt_versions", {
  id: int("id").autoincrement().primaryKey(),
  sessionKey: varchar("sessionKey", { length: 64 }).notNull(),
  versionNumber: int("versionNumber").notNull().default(1),
  promptText: text("promptText").notNull(),
  tokenCount: int("tokenCount").default(0),
  scoreClarity: int("scoreClarity").default(0),
  scoreSpecificity: int("scoreSpecificity").default(0),
  scoreRole: int("scoreRole").default(0),
  scoreConstraints: int("scoreConstraints").default(0),
  scoreFormat: int("scoreFormat").default(0),
  scoreTemperature: int("scoreTemperature").default(0),
  scoreGlobal: int("scoreGlobal").default(0),
  classification: mysqlEnum("classification", ["Básico", "Estable", "Óptimo"]).default("Básico"),
  suggestions: json("suggestions"),
  improvedPrompt: text("improvedPrompt"),
  optimizedPrompt: text("optimizedPrompt"),
  optimizedTokenCount: int("optimizedTokenCount").default(0),
  versionType: mysqlEnum("versionType", ["original", "improved", "optimized"]).default("original"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PromptSession = typeof promptSessions.$inferSelect;
export type InsertPromptSession = typeof promptSessions.$inferInsert;
export type PromptVersion = typeof promptVersions.$inferSelect;
export type InsertPromptVersion = typeof promptVersions.$inferInsert;
