import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertProjectSchema, insertTaskSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  setupAuth(app);

  app.get("/api/users", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const users = await storage.getUsers();
    res.json(users);
  });

  app.get("/api/projects", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const projects = await storage.getProjects(req.user.id);
    res.json(projects);
  });

  app.post("/api/projects", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    const parsed = insertProjectSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).send(parsed.error.message);

    const project = await storage.createProject({
      ...parsed.data,
      ownerId: req.user.id,
    });
    res.status(201).json(project);
  });

  app.get("/api/projects/:projectId/tasks", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasks(Number(req.params.projectId));
    res.json(tasks);
  });

  app.post("/api/projects/:projectId/tasks", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    const parsed = insertTaskSchema.safeParse({
      ...req.body,
      projectId: Number(req.params.projectId),
    });
    if (!parsed.success) return res.status(400).send(parsed.error.message);

    const task = await storage.createTask(parsed.data);
    res.status(201).json(task);
  });

  app.patch("/api/tasks/:taskId/status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const task = await storage.getTask(Number(req.params.taskId));
    if (!task) return res.status(404).send("Task not found");

    const updatedTask = await storage.updateTaskStatus(
      task.id,
      req.body.status,
    );
    res.json(updatedTask);
  });

  const httpServer = createServer(app);
  return httpServer;
}