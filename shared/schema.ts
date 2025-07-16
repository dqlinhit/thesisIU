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
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["developer", "manager"] }).notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  emailVerifiedAt: timestamp("email_verified_at"),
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

// New tables for comments and notifications
export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  taskId: integer("task_id")
    .notNull()
    .references(() => tasks.id),
  authorId: integer("author_id")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at"),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  type: text("type", { enum: ["mention", "task_update", "comment"] }).notNull(),
  content: text("content").notNull(),
  recipientId: integer("recipient_id")
    .notNull()
    .references(() => users.id),
  senderId: integer("sender_id")
    .notNull()
    .references(() => users.id),
  taskId: integer("task_id")
    .references(() => tasks.id),
  commentId: integer("comment_id")
    .references(() => comments.id),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const emailVerificationTokens = pgTable("email_verification_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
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

// Update task relations to include comments
export const taskRelations = relations(tasks, ({ one, many }) => ({
  sprint: one(sprints, {
    fields: [tasks.sprintId],
    references: [sprints.id],
  }),
  project: one(projects, {
    fields: [tasks.projectId],
    references: [projects.id],
  }),
  comments: many(comments),
}));

// Update user relations to include notifications
export const userRelations = relations(users, ({ many }) => ({
  projects: many(projectDevelopers),
  notifications: many(notifications, { relationName: "userNotifications" }),
  sentNotifications: many(notifications, { relationName: "userSentNotifications" }),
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

// Add relations for new tables
export const commentRelations = relations(comments, ({ one }) => ({
  task: one(tasks, {
    fields: [comments.taskId],
    references: [tasks.id],
  }),
  author: one(users, {
    fields: [comments.authorId],
    references: [users.id],
  }),
}));

export const notificationRelations = relations(notifications, ({ one }) => ({
  recipient: one(users, {
    fields: [notifications.recipientId],
    references: [users.id],
  }),
  sender: one(users, {
    fields: [notifications.senderId],
    references: [users.id],
  }),
  task: one(tasks, {
    fields: [notifications.taskId],
    references: [tasks.id],
  }),
  comment: one(comments, {
    fields: [notifications.commentId],
    references: [comments.id],
  }),
}));

export const passwordResetTokenRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, {
    fields: [passwordResetTokens.userId],
    references: [users.id],
  }),
}));

export const emailVerificationTokenRelations = relations(emailVerificationTokens, ({ one }) => ({
  user: one(users, {
    fields: [emailVerificationTokens.userId],
    references: [users.id],
  }),
}));


// Schemas
export const insertSprintSchema = createInsertSchema(sprints).extend({
  startDate: z.string().transform((str) => new Date(str)),
  endDate: z.string().transform((str) => new Date(str)),
});

export const insertUserSchema = createInsertSchema(users).extend({
  email: z.string().email("Please enter a valid email address").optional(),
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
  role: z.enum(["developer", "manager"]),
});

export const registerSchema = insertUserSchema.extend({
  confirmPassword: z.string(),
  acceptTerms: z.boolean().refine(val => val === true, "You must accept the Terms of Service and Privacy Policy"),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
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

export const updateProjectSchema = insertProjectSchema.partial().extend({
  developerIds: z.array(z.number()).optional(),
});

// Add schemas for new tables
export const insertCommentSchema = createInsertSchema(comments).extend({
  content: z.string().min(1, "Comment content is required"),
});

export const insertNotificationSchema = createInsertSchema(notifications).extend({
  type: z.enum(["mention", "task_update", "comment"]),
  content: z.string().min(1, "Notification content is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens);
export const insertEmailVerificationTokenSchema = createInsertSchema(emailVerificationTokens);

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

// Add types for new tables
export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;
export type EmailVerificationToken = typeof emailVerificationTokens.$inferSelect;
export type InsertEmailVerificationToken = z.infer<typeof insertEmailVerificationTokenSchema>;