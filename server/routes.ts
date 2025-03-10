import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertProjectSchema, insertTaskSchema, updateProjectSchema, insertSprintSchema, insertCommentSchema, insertNotificationSchema } from "@shared/schema";
import express from 'express';
import { WebSocketServer, WebSocket } from "ws";

interface WebSocketMessage {
  type: 'comment' | 'notification';
  data: any;
}

export async function registerRoutes(app: Express): Promise<Server> {
  setupAuth(app);
  app.use(express.json());

  // Create HTTP server
  const httpServer = createServer(app);

  // Setup WebSocket server with authentication handling
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws',
    verifyClient: (info, done) => {
      // Parse the session from the upgrade request
      const sessionParser = app.get('sessionParser');
      sessionParser(info.req, {} as any, () => {
        if ((info.req as any).session?.passport?.user) {
          done(true);
        } else {
          done(false, 401, 'Unauthorized');
        }
      });
    }
  });

  // Store connected clients with their user IDs
  const clients = new Map<WebSocket, number>();

  wss.on('connection', (socket: WebSocket, request: any) => {
    const userId = request.session?.passport?.user?.id;
    if (userId) {
      clients.set(socket, userId);

      socket.on('message', async (message: string) => {
        try {
          const data: WebSocketMessage = JSON.parse(message.toString());

          // Broadcast to all connected clients
          clients.forEach((clientUserId, clientSocket) => {
            if (clientSocket.readyState === WebSocket.OPEN) {
              clientSocket.send(JSON.stringify({
                ...data,
                senderId: userId
              }));
            }
          });
        } catch (error) {
          console.error('WebSocket message error:', error);
        }
      });

      socket.on('close', () => {
        clients.delete(socket);
      });
    }
  });

  // Add GET endpoint for task comments
  app.get("/api/tasks/:taskId/comments", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const taskId = Number(req.params.taskId);
      const task = await storage.getTask(taskId);
      if (!task) return res.status(404).json({ error: "Task not found" });

      const comments = await storage.getTaskComments(taskId);

      // Get author details for each comment
      const commentsWithAuthors = await Promise.all(
        comments.map(async (comment) => {
          const author = await storage.getUser(comment.authorId);
          return { ...comment, author };
        })
      );

      res.json(commentsWithAuthors);
    } catch (error) {
      console.error('Error fetching comments:', error);
      res.status(500).json({ error: "Failed to fetch comments" });
    }
  });

  // Update POST endpoint for creating comments
  app.post("/api/tasks/:taskId/comments", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const parsed = insertCommentSchema.safeParse({
        ...req.body,
        taskId: Number(req.params.taskId),
        authorId: req.user.id
      });

      if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

      const task = await storage.getTask(parsed.data.taskId);
      if (!task) return res.status(404).json({ error: "Task not found" });

      // Create the comment in the database
      const comment = await storage.createComment(parsed.data);

      // Get author details
      const author = await storage.getUser(comment.authorId);
      const commentWithAuthor = { ...comment, author };

      // Broadcast comment to all connected clients
      const message: WebSocketMessage = {
        type: 'comment',
        data: commentWithAuthor
      };

      clients.forEach((clientUserId, clientSocket) => {
        if (clientSocket.readyState === WebSocket.OPEN) {
          clientSocket.send(JSON.stringify(message));
        }
      });

      res.status(201).json(commentWithAuthor);
    } catch (error) {
      console.error('Error creating comment:', error);
      res.status(500).json({ error: "Failed to create comment" });
    }
  });

  // Add notification endpoints
  app.post("/api/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const parsed = insertNotificationSchema.safeParse({
        ...req.body,
        senderId: req.user.id
      });

      if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

      // Broadcast notification to all connected clients
      const message: WebSocketMessage = {
        type: 'notification',
        data: parsed.data
      };

      clients.forEach((clientUserId, clientSocket) => {
        if (clientSocket.readyState === WebSocket.OPEN) {
          clientSocket.send(JSON.stringify(message));
        }
      });

      res.status(201).json(parsed.data);
    } catch (error) {
      console.error('Error creating notification:', error);
      res.status(500).json({ error: "Failed to create notification" });
    }
  });

  app.get("/api/projects/:projectId/tasks", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const tasks = await storage.getTasks(Number(req.params.projectId));
    res.json(tasks);  // Explicitly set Content-Type to application/json
  });

  app.get("/api/projects", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const projects = await storage.getProjects(req.user.id);
    res.json(projects);
  });

  app.get("/api/projects/:projectId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const project = await storage.getProject(Number(req.params.projectId));
    if (!project) return res.status(404).send("Project not found");
    res.json(project);
  });

  app.get("/api/projects/:projectId/developers", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const developers = await storage.getProjectDevelopers(Number(req.params.projectId));
    res.json(developers);
  });

  app.get("/api/developers", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const developers = await storage.getDevelopers();
    res.json(developers);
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

  app.patch("/api/projects/:projectId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    const project = await storage.getProject(Number(req.params.projectId));
    if (!project) return res.status(404).send("Project not found");
    if (project.ownerId !== req.user.id) return res.sendStatus(403);

    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).send(parsed.error.message);

    const updatedProject = await storage.updateProject(project.id, parsed.data);
    res.json(updatedProject);
  });

  app.post("/api/projects/:projectId/tasks", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    try {
      console.log('Create task request body:', req.body);

      const taskData = {
        ...req.body,
        projectId: Number(req.params.projectId),
        // Ensure numerical fields are properly typed
        assigneeId: Number(req.body.assigneeId),
        storyPoints: Number(req.body.storyPoints),
        // Handle optional fields
        sprintId: req.body.sprintId ? Number(req.body.sprintId) : null,
        dueDate: req.body.dueDate || null,
        completedAt: null
      };

      console.log('Parsed task data:', taskData);

      const parsed = insertTaskSchema.safeParse(taskData);

      if (!parsed.success) {
        console.error('Task validation error:', parsed.error);
        return res.status(400).json({ error: parsed.error.message });
      }

      const task = await storage.createTask(parsed.data);
      res.status(201).json(task);
    } catch (error) {
      console.error('Error creating task:', error);
      res.status(500).json({ error: "Failed to create task" });
    }
  });

  app.patch("/api/tasks/:taskId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const task = await storage.getTask(Number(req.params.taskId));
      if (!task) return res.status(404).json({ error: "Task not found" });

      // Only allow managers or the assigned user to update the task
      if (req.user.role !== "manager" && task.assigneeId !== req.user.id) {
        return res.sendStatus(403);
      }

      const parsed = insertTaskSchema.partial().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

      const updatedTask = await storage.updateTask(task.id, parsed.data);
      res.json(updatedTask);
    } catch (error) {
      console.error('Error updating task:', error);
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  app.patch("/api/tasks/:taskId/status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const task = await storage.getTask(Number(req.params.taskId));
      if (!task) return res.status(404).json({ error: "Task not found" });

      const updatedTask = await storage.updateTask(task.id, {
        status: req.body.status,
        completedAt: req.body.completedAt ? new Date(req.body.completedAt) : null
      });

      res.json(updatedTask);
    } catch (error) {
      console.error('Error updating task status:', error);
      res.status(500).json({ error: "Failed to update task status" });
    }
  });

  app.patch("/api/tasks/:taskId/assign-sprint", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const task = await storage.getTask(Number(req.params.taskId));
    if (!task) return res.status(404).send("Task not found");

    // If sprintId is null, it means we're moving the task back to backlog
    const sprintId = req.body.sprintId === null ? null : Number(req.body.sprintId);

    if (sprintId !== null) {
      // Verify sprint exists and belongs to the same project
      const sprint = await storage.getSprint(sprintId);
      if (!sprint) return res.status(404).send("Sprint not found");
      if (sprint.projectId !== task.projectId) return res.status(400).send("Sprint and task must belong to the same project");
    }

    const updatedTask = await storage.updateTaskSprint(task.id, sprintId);
    res.json(updatedTask);
  });

  app.get("/api/projects/:projectId/sprints", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const sprints = await storage.getSprints(Number(req.params.projectId));
    res.json(sprints);
  });

  app.get("/api/projects/:projectId/sprints/historical", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    const sprints = await storage.getSprints(Number(req.params.projectId));
    res.json(sprints);
  });

  app.post("/api/projects/:projectId/sprints", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    const parsed = insertSprintSchema.safeParse({
      ...req.body,
      projectId: Number(req.params.projectId),
    });
    if (!parsed.success) return res.status(400).send(parsed.error.message);

    const sprint = await storage.createSprint(parsed.data);
    res.status(201).json(sprint);
  });

  app.patch("/api/projects/:projectId/sprints/:sprintId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    try {
      const sprint = await storage.getSprint(Number(req.params.sprintId));
      if (!sprint) return res.status(404).json({ error: "Sprint not found" });

      const parsed = insertSprintSchema.partial().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

      const updatedSprint = await storage.updateSprint(sprint.id, parsed.data);
      res.json(updatedSprint);
    } catch (error) {
      console.error('Error updating sprint:', error);
      res.status(500).json({ error: "Failed to update sprint" });
    }
  });

  app.delete("/api/projects/:projectId/sprints/:sprintId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (req.user.role !== "manager") return res.sendStatus(403);

    try {
      const sprint = await storage.getSprint(Number(req.params.sprintId));
      if (!sprint) return res.status(404).json({ error: "Sprint not found" });

      // Move all tasks from this sprint back to backlog
      const sprintTasks = await storage.getTasks(Number(req.params.projectId));
      for (const task of sprintTasks) {
        if (task.sprintId === sprint.id) {
          await storage.updateTaskSprint(task.id, null);
        }
      }

      await storage.deleteSprint(sprint.id);
      res.json({ message: "Sprint deleted successfully" });
    } catch (error) {
      console.error('Error deleting sprint:', error);
      res.status(500).json({ error: "Failed to delete sprint" });
    }
  });

  return httpServer;
}