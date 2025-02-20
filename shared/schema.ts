import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Existing tables remain unchanged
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

// New tables for User Story Management
export const userStories = pgTable("user_stories", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  priority: integer("priority").notNull(),
  storyPoints: integer("story_points"),
  status: text("status", { enum: ["new", "refined", "ready", "in_progress", "done"] }).notNull(),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  assigneeId: integer("assignee_id")
    .references(() => users.id),
});

export const acceptanceCriteria = pgTable("acceptance_criteria", {
  id: serial("id").primaryKey(),
  description: text("description").notNull(),
  isCompleted: boolean("is_completed").notNull().default(false),
  userStoryId: integer("user_story_id")
    .notNull()
    .references(() => userStories.id),
});

// Define relations
export const projectRelations = relations(projects, ({ many, one }) => ({
  developers: many(projectDevelopers),
  owner: one(users, {
    fields: [projects.ownerId],
    references: [users.id],
  }),
  userStories: many(userStories),
}));

export const userRelations = relations(users, ({ many }) => ({
  projects: many(projectDevelopers),
  assignedStories: many(userStories, { relationName: "assignee" }),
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

export const userStoryRelations = relations(userStories, ({ one, many }) => ({
  project: one(projects, {
    fields: [userStories.projectId],
    references: [projects.id],
  }),
  assignee: one(users, {
    fields: [userStories.assigneeId],
    references: [users.id],
  }),
  acceptanceCriteria: many(acceptanceCriteria),
}));

// Schemas
export const insertUserSchema = createInsertSchema(users).extend({
  role: z.enum(["developer", "manager"]),
});

export const insertProjectSchema = createInsertSchema(projects);
export const insertTaskSchema = createInsertSchema(tasks);
export const insertUserStorySchema = createInsertSchema(userStories).extend({
  acceptanceCriteria: z.array(z.string()).optional(),
});
export const insertAcceptanceCriteriaSchema = createInsertSchema(acceptanceCriteria);

export const updateProjectSchema = insertProjectSchema.extend({
  developerIds: z.array(z.number()),
});

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type UserStory = typeof userStories.$inferSelect;
export type InsertUserStory = z.infer<typeof insertUserStorySchema>;
export type AcceptanceCriteria = typeof acceptanceCriteria.$inferSelect;
export type InsertAcceptanceCriteria = z.infer<typeof insertAcceptanceCriteriaSchema>;