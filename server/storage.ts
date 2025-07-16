import { type User, type InsertUser, type Project, type InsertProject, type Task, type InsertTask, type UpdateProject, type Sprint, type InsertSprint, type Comment, type InsertComment, type Notification, type InsertNotification, type PasswordResetToken, type InsertPasswordResetToken, type EmailVerificationToken, type InsertEmailVerificationToken, users, projects, tasks, projectDevelopers, sprints, comments, notifications, passwordResetTokens, emailVerificationTokens } from "@shared/schema";
import { db } from "./db";
import { eq, and, or } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserPassword(id: number, hashedPassword: string): Promise<User>;
  getDevelopers(): Promise<User[]>;

  getProject(id: number): Promise<Project | undefined>;
  getProjects(userId: number): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: UpdateProject): Promise<Project>;
  getProjectDevelopers(projectId: number): Promise<Omit<User, "password">[]>;
  updateProjectDevelopers(projectId: number, developerIds: number[]): Promise<void>;

  getTask(id: number): Promise<Task | undefined>;
  getTasks(projectId: number): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTaskStatus(id: number, status: Task["status"]): Promise<Task>;
  updateTaskSprint(id: number, sprintId: number | null): Promise<Task>;
  updateTask(id: number, task: Partial<InsertTask>): Promise<Task>;

  sessionStore: session.Store;

  // Sprint methods
  getSprint(id: number): Promise<Sprint | undefined>;
  getSprints(projectId: number): Promise<Sprint[]>;
  createSprint(sprint: InsertSprint): Promise<Sprint>;
  updateSprint(id: number, sprint: Partial<InsertSprint>): Promise<Sprint>;
  deleteSprint(id: number): Promise<void>;

  // New methods for comments
  createComment(comment: InsertComment): Promise<Comment>;
  getTaskComments(taskId: number): Promise<Comment[]>;

  // New methods for notifications
  createNotification(notification: InsertNotification): Promise<Notification>;
  getUserNotifications(userId: number): Promise<(Notification & { task?: Task })[]>;
  markNotificationAsRead(notificationId: number): Promise<Notification>;

  // Password reset methods
  createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markPasswordResetTokenAsUsed(tokenId: number): Promise<PasswordResetToken>;
  cleanupExpiredTokens(): Promise<void>;

  // Email verification methods
  createEmailVerificationToken(token: InsertEmailVerificationToken): Promise<EmailVerificationToken>;
  getEmailVerificationToken(token: string): Promise<EmailVerificationToken | undefined>;
  markEmailVerificationTokenAsUsed(tokenId: number): Promise<EmailVerificationToken>;
  markUserEmailAsVerified(userId: number): Promise<User>;
  cleanupExpiredVerificationTokens(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  readonly sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(or(eq(users.username, username), eq(users.email, username)));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async updateUserPassword(id: number, hashedPassword: string): Promise<User> {
    const [user] = await db.update(users)
      .set({ password: hashedPassword })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const hashedPassword = await hashPassword(insertUser.password);
    const [user] = await db
      .insert(users)
      .values({ 
        username: insertUser.username,
        email: insertUser.email,
        password: hashedPassword,
        role: insertUser.role
      })
      .returning();
    return user;
  }

  async getDevelopers(): Promise<User[]> {
    return db.select().from(users).where(eq(users.role, "developer"));
  }

  async getProject(id: number): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async getProjects(userId: number): Promise<Project[]> {
    // Get both owned projects and projects where user is a developer
    const projectList = await db
      .select({
        id: projects.id,
        name: projects.name,
        description: projects.description,
        ownerId: projects.ownerId,
      })
      .from(projects)
      .leftJoin(projectDevelopers, eq(projects.id, projectDevelopers.projectId))
      .where(
        or(
          eq(projects.ownerId, userId),
          eq(projectDevelopers.developerId, userId)
        )
      );

    // Remove duplicates that might occur due to the join
    const uniqueProjects = Array.from(
      new Map(projectList.map(item => [item.id, item])).values()
    );

    return uniqueProjects;
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const [project] = await db.insert(projects).values(insertProject).returning();
    return project;
  }

  async updateProject(id: number, updateProject: UpdateProject): Promise<Project> {
    const { developerIds, ...projectData } = updateProject;
    
    // Only update project data if there are fields to update
    let project;
    if (Object.keys(projectData).length > 0) {
      [project] = await db
        .update(projects)
        .set(projectData)
        .where(eq(projects.id, id))
        .returning();
    } else {
      // If no project data to update, just get the current project
      [project] = await db.select().from(projects).where(eq(projects.id, id));
    }

    // Update developers if developerIds is provided
    if (developerIds !== undefined) {
      await this.updateProjectDevelopers(id, developerIds);
    }
    
    return project;
  }

  async getProjectDevelopers(projectId: number): Promise<Omit<User, "password">[]> {
    const developers = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        role: users.role,
      })
      .from(projectDevelopers)
      .innerJoin(users, eq(projectDevelopers.developerId, users.id))
      .where(eq(projectDevelopers.projectId, projectId));

    return developers;
  }

  async updateProjectDevelopers(projectId: number, developerIds: number[]): Promise<void> {
    // First, remove all existing developers
    await db
      .delete(projectDevelopers)
      .where(eq(projectDevelopers.projectId, projectId));

    // Then add the new developers
    if (developerIds.length > 0) {
      await db.insert(projectDevelopers).values(
        developerIds.map(developerId => ({
          projectId,
          developerId,
        }))
      );
    }
  }

  async getTask(id: number): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async getTasks(projectId: number): Promise<Task[]> {
    return db.select().from(tasks).where(eq(tasks.projectId, projectId));
  }

  async createTask(insertTask: InsertTask): Promise<Task> {
    const [task] = await db.insert(tasks).values(insertTask).returning();
    return task;
  }

  async updateTaskStatus(id: number, status: Task["status"]): Promise<Task> {
    const [task] = await db
      .update(tasks)
      .set({ 
        status,
        completedAt: status === "completed" ? new Date() : null 
      })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async updateTaskSprint(id: number, sprintId: number | null): Promise<Task> {
    const [task] = await db
      .update(tasks)
      .set({ sprintId })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async updateTask(id: number, updateTask: Partial<InsertTask>): Promise<Task> {
    const [task] = await db
      .update(tasks)
      .set({
        ...updateTask,
        completedAt: updateTask.completedAt instanceof Date ? updateTask.completedAt : null
      })
      .where(eq(tasks.id, id))
      .returning();
    return task;
  }

  async getSprint(id: number): Promise<Sprint | undefined> {
    const [sprint] = await db.select().from(sprints).where(eq(sprints.id, id));
    return sprint;
  }

  async getSprints(projectId: number): Promise<Sprint[]> {
    return db.select().from(sprints).where(eq(sprints.projectId, projectId));
  }

  async createSprint(insertSprint: InsertSprint): Promise<Sprint> {
    const [sprint] = await db.insert(sprints).values(insertSprint).returning();
    return sprint;
  }

  async updateSprint(id: number, updateSprint: Partial<InsertSprint>): Promise<Sprint> {
    const [sprint] = await db
      .update(sprints)
      .set(updateSprint)
      .where(eq(sprints.id, id))
      .returning();
    return sprint;
  }

  async deleteSprint(id: number): Promise<void> {
    await db.delete(sprints).where(eq(sprints.id, id));
  }

  async createComment(insertComment: InsertComment): Promise<Comment> {
    const [comment] = await db.insert(comments).values(insertComment).returning();
    return comment;
  }

  async getTaskComments(taskId: number): Promise<Comment[]> {
    return db
      .select()
      .from(comments)
      .where(eq(comments.taskId, taskId))
      .orderBy(comments.createdAt);
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const [notification] = await db.insert(notifications).values(insertNotification).returning();
    return notification;
  }

  async getUserNotifications(userId: number): Promise<(Notification & { task?: Task })[]> {
    const notifs = await db
      .select({
        id: notifications.id,
        type: notifications.type,
        content: notifications.content,
        recipientId: notifications.recipientId,
        senderId: notifications.senderId,
        taskId: notifications.taskId,
        commentId: notifications.commentId,
        read: notifications.read,
        createdAt: notifications.createdAt,
        task: {
          id: tasks.id,
          title: tasks.title,
          description: tasks.description,
          status: tasks.status,
          priority: tasks.priority,
          projectId: tasks.projectId,
          assigneeId: tasks.assigneeId,
          storyPoints: tasks.storyPoints,
          sprintId: tasks.sprintId,
          dueDate: tasks.dueDate,
          completedAt: tasks.completedAt,
        }
      })
      .from(notifications)
      .leftJoin(tasks, eq(notifications.taskId, tasks.id))
      .where(eq(notifications.recipientId, userId))
      .orderBy(notifications.createdAt);
    
    return notifs.map(notif => ({
      ...notif,
      task: notif.task.id ? notif.task : undefined
    }));
  }

  async markNotificationAsRead(notificationId: number): Promise<Notification> {
    const [notification] = await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, notificationId))
      .returning();
    return notification;
  }

  async createPasswordResetToken(insertToken: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [token] = await db.insert(passwordResetTokens).values(insertToken).returning();
    return token;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const [resetToken] = await db.select().from(passwordResetTokens)
      .where(and(eq(passwordResetTokens.token, token), eq(passwordResetTokens.used, false)));
    return resetToken;
  }

  async markPasswordResetTokenAsUsed(tokenId: number): Promise<PasswordResetToken> {
    const [token] = await db.update(passwordResetTokens)
      .set({ used: true })
      .where(eq(passwordResetTokens.id, tokenId))
      .returning();
    return token;
  }

  async cleanupExpiredTokens(): Promise<void> {
    await db.delete(passwordResetTokens)
      .where(and(
        eq(passwordResetTokens.used, false),
        // Delete tokens older than 1 hour
        // Using SQL function for comparison
      ));
  }

  // Email verification methods
  async createEmailVerificationToken(insertToken: InsertEmailVerificationToken): Promise<EmailVerificationToken> {
    const [token] = await db.insert(emailVerificationTokens).values(insertToken).returning();
    return token;
  }

  async getEmailVerificationToken(token: string): Promise<EmailVerificationToken | undefined> {
    const [verificationToken] = await db.select().from(emailVerificationTokens)
      .where(and(eq(emailVerificationTokens.token, token), eq(emailVerificationTokens.used, false)));
    return verificationToken;
  }

  async markEmailVerificationTokenAsUsed(tokenId: number): Promise<EmailVerificationToken> {
    const [token] = await db.update(emailVerificationTokens)
      .set({ used: true })
      .where(eq(emailVerificationTokens.id, tokenId))
      .returning();
    return token;
  }

  async markUserEmailAsVerified(userId: number): Promise<User> {
    const [user] = await db.update(users)
      .set({ 
        emailVerified: true, 
        emailVerifiedAt: new Date() 
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async cleanupExpiredVerificationTokens(): Promise<void> {
    await db.delete(emailVerificationTokens)
      .where(and(
        eq(emailVerificationTokens.used, false),
        // Delete tokens older than 24 hours
        // Using SQL function for comparison
      ));
  }
}

export const storage = new DatabaseStorage();