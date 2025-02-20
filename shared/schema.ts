import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["developer", "manager"] }).notNull(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  ownerId: integer("owner_id")
    .notNull()
    .references(() => users.id),
});

export const projectDevelopers = pgTable("project_developers", {
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  developerId: integer("developer_id")
    .notNull()
    .references(() => users.id),
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: text("status", { enum: ["todo", "in_progress", "completed"] }).notNull(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  assigneeId: integer("assignee_id")
    .notNull()
    .references(() => users.id),
});

// Define relations
export const projectRelations = relations(projects, ({ many, one }) => ({
  developers: many(projectDevelopers),
  owner: one(users, {
    fields: [projects.ownerId],
    references: [users.id],
  }),
}));

export const userRelations = relations(users, ({ many }) => ({
  projects: many(projectDevelopers),
}));

export const projectDeveloperRelations = relations(projectDevelopers, ({ one }) => ({
  project: one(projects, {
    fields: [projectDevelopers.projectId],
    references: [projects.id],
  }),
  developer: one(users, {
    fields: [projectDevelopers.developerId],
    references: [users.id],
  }),
}));

export const insertUserSchema = createInsertSchema(users).extend({
  role: z.enum(["developer", "manager"]),
});

export const insertProjectSchema = createInsertSchema(projects);
export const insertTaskSchema = createInsertSchema(tasks);

export const updateProjectSchema = insertProjectSchema.extend({
  developerIds: z.array(z.number()),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type InsertTask = z.infer<typeof insertTaskSchema>;