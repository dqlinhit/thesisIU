import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// New Sprint Planning tables
export const sprints = pgTable("sprints", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  goal: text("goal").notNull(),
  capacity: integer("capacity").notNull(),
  velocity: integer("velocity"),
  status: text("status", { enum: ["planned", "active", "completed"] }).notNull(),
  locked: boolean("locked").notNull().default(false),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
});

// Tasks table with added priority and completedAt
export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  status: text("status", { enum: ["todo", "in_progress", "completed"] }).notNull(),
  priority: text("priority", { enum: ["low", "medium", "high"] }).notNull().default("medium"),
  projectId: integer("project_id")
    .notNull()
    .references(() => projects.id),
  assigneeId: integer("assignee_id")
    .notNull()
    .references(() => users.id),
  storyPoints: integer("story_points").notNull(),
  sprintId: integer("sprint_id")
    .references(() => sprints.id),
  dueDate: timestamp("due_date"),
  completedAt: timestamp("completed_at"),
});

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

// Relations
export const projectRelations = relations(projects, ({ many, one }) => ({
  developers: many(projectDevelopers),
  owner: one(users, {
    fields: [projects.ownerId],
    references: [users.id],
  }),
  sprints: many(sprints),
  tasks: many(tasks),
}));

export const sprintRelations = relations(sprints, ({ many }) => ({
  tasks: many(tasks),
}));

export const taskRelations = relations(tasks, ({ one }) => ({
  sprint: one(sprints, {
    fields: [tasks.sprintId],
    references: [sprints.id],
  }),
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
}));

// Existing relations remain unchanged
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

// Schemas
export const insertSprintSchema = createInsertSchema(sprints).extend({
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().transform((str) => new Date(str)),
});

export const insertUserSchema = createInsertSchema(users).extend({
  role: z.enum(["developer", "manager"]),
});

export const insertProjectSchema = createInsertSchema(projects);
export const insertTaskSchema = createInsertSchema(tasks).extend({
  dueDate: z.string().nullable().transform(str => str ? new Date(str) : null),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  completedAt: z.string().nullable().transform(str => str ? new Date(str) : null),
  // Ensure all required fields are properly typed
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  assigneeId: z.number().min(1, "Assignee is required"),
  storyPoints: z.number().min(1, "Story points are required"),
  status: z.enum(["todo", "in_progress", "completed"]).default("todo"),
  projectId: z.number(),
  sprintId: z.number().nullable().optional(),
});

export const updateProjectSchema = insertProjectSchema.extend({
  developerIds: z.array(z.number()),
});

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type Sprint = typeof sprints.$inferSelect;
export type InsertSprint = z.infer<typeof insertSprintSchema>;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type InsertTask = z.infer<typeof insertTaskSchema>;