import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertProjectSchema, insertTaskSchema, updateProjectSchema, insertSprintSchema, insertCommentSchema, insertNotificationSchema } from "@shared/schema";
import express from 'express';
import { WebSocketServer, WebSocket } from "ws";

interface WebSocketMessage {
  type: 'comment' | 'notification' | 'auth';
  data: any;
}

function extractMentions(content: string): string[] {
  const mentionRegex = /@(\w+)/g;
  const matches = content.match(mentionRegex);
  return matches ? matches.map(match => match.slice(1)) : [];
}

// Enhanced function to track notification delivery
async function createMentionNotification(
  mentionedUsername: string, 
  senderId: number, 
  taskId: number, 
  commentId: number, 
  content: string,
  clients: Map<WebSocket, number>
): Promise<boolean> {
  try {
    // Find the user by username
    const users = await storage.getDevelopers();
    const mentionedUser = users.find(user => user.username === mentionedUsername);
    
    if (!mentionedUser || mentionedUser.id === senderId) {
      return false; // User not found or is the sender
    }
    
    // Get task details for better notification content
    const task = await storage.getTask(taskId);
    const taskTitle = task ? task.title : "a task";
    
    // Create notification
    const notification = await storage.createNotification({
      type: "mention",
      content: `You were mentioned in "${taskTitle}": ${content}`,
      recipientId: mentionedUser.id,
      senderId: senderId,
      taskId: taskId,
      commentId: commentId,
      read: false,
    });
    
    // Broadcast notification
    const notificationMessage: WebSocketMessage = {
      type: 'notification',
      data: notification
    };
    
    // Send mention notification only to the specific mentioned user
    clients.forEach((userId, clientSocket) => {
      if (clientSocket.readyState === WebSocket.OPEN && userId === mentionedUser.id) {
        clientSocket.send(JSON.stringify(notificationMessage));
      }
    });
    
    return true;
  } catch (error) {
    console.error('Error creating mention notification:', error);
    return false;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  setupAuth(app);
  app.use(express.json());

  // Create HTTP server
  const httpServer = createServer(app);

  // Setup WebSocket server
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws'
  });

  // Store connected clients with their user IDs
  const clients = new Map<WebSocket, number>();

  wss.on('connection', (socket: WebSocket, request) => {
    // Extract user ID from session or auth token
    // For now, we'll set a temporary ID and update it when user connects
    clients.set(socket, 0); // Will be updated when user authenticates

    socket.on('message', async (message: string) => {
      try {
        const data: WebSocketMessage = JSON.parse(message.toString());
        
        // Handle authentication message to associate socket with user ID
        if (data.type === 'auth' && data.data.userId) {
          clients.set(socket, data.data.userId);
          console.log(`WebSocket client authenticated for user ${data.data.userId}`);
          return;
        }

        // Broadcast to all connected clients (for comments and general updates)
        clients.forEach((_, clientSocket) => {
          if (clientSocket.readyState === WebSocket.OPEN) {
            clientSocket.send(JSON.stringify(data));
          }
        });
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    socket.on('close', () => {
      clients.delete(socket);
    });
  });

  // Add GET endpoint for notifications
  app.get("/api/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const notifications = await storage.getUserNotifications(req.user.id);
      res.json(notifications);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // Add endpoint to mark notification as read
  app.patch("/api/notifications/:notificationId/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const notification = await storage.markNotificationAsRead(Number(req.params.notificationId));
      res.json(notification);
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  // Update the task status endpoint to include more notification context
  app.patch("/api/tasks/:taskId/status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const task = await storage.getTask(Number(req.params.taskId));
      if (!task) return res.status(404).json({ error: "Task not found" });

      const updatedTask = await storage.updateTask(task.id, {
        status: req.body.status,
        completedAt: req.body.completedAt ? new Date(req.body.completedAt) : null
      });

      // Create notification for task assignee
      if (task.assigneeId && task.assigneeId !== req.user.id) {
        console.log('Creating notification for task status update:', {
          assigneeId: task.assigneeId,
          senderId: req.user.id,
          status: req.body.status
        });

        const sender = await storage.getUser(req.user.id);
        if (!sender) {
          console.error('Sender not found:', req.user.id);
          return res.status(500).json({ error: "Failed to get sender details" });
        }

        const notification = await storage.createNotification({
          type: "task_update",
          content: `${sender.username} changed "${task.title}" status to ${req.body.status}`,
          recipientId: task.assigneeId,
          senderId: req.user.id,
          taskId: task.id,
          commentId: null,
          read: false,
        });

        // Broadcast notification with additional context
        const message: WebSocketMessage = {
          type: 'notification',
          data: {
            ...notification,
            task: updatedTask,
            sender: {
              id: sender.id,
              username: sender.username
            }
          }
        };

        console.log('Broadcasting task status update notification:', message);

        // Send notification only to the specific user (assignee)
        clients.forEach((userId, clientSocket) => {
          if (clientSocket.readyState === WebSocket.OPEN && userId === task.assigneeId) {
            clientSocket.send(JSON.stringify(message));
          }
        });
      }

      res.json(updatedTask);
    } catch (error) {
      console.error('Error updating task status:', error);
      res.status(500).json({ error: "Failed to update task status" });
    }
  });

  // Add GET endpoint for task comments - this was accidentally removed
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
  // Add POST endpoint for creating comments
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

      // Create the comment
      const comment = await storage.createComment(parsed.data);

      // Get author details
      const author = await storage.getUser(comment.authorId);
      const commentWithAuthor = { ...comment, author };

      // Handle mentions with improved tracking
      const mentions = extractMentions(comment.content);
      if (mentions.length) {
        console.log('Detected mentions:', mentions);
        
        // Process each mention with the enhanced function
        const notificationResults = await Promise.all(
          mentions.map(username => 
            createMentionNotification(
              username,
              req.user.id,
              task.id,
              comment.id,
              comment.content,
              clients
            )
          )
        );
        
        const successfulMentions = notificationResults.filter(result => result).length;
        console.log(`Successfully notified ${successfulMentions} of ${mentions.length} mentioned users`);
      }

      // Notify task assignee about the comment if different from comment author
      if (task.assigneeId && task.assigneeId !== req.user.id) {
        const notification = await storage.createNotification({
          type: "comment",
          content: comment.content,
          recipientId: task.assigneeId,
          senderId: req.user.id,
          taskId: task.id,
          commentId: comment.id,
          read: false,
        });

        // Broadcast notification
        const notificationMessage: WebSocketMessage = {
          type: 'notification',
          data: notification
        };

        clients.forEach((_, clientSocket) => {
          if (clientSocket.readyState === WebSocket.OPEN) {
            clientSocket.send(JSON.stringify(notificationMessage));
          }
        });
      }

      // Broadcast comment
      const commentMessage: WebSocketMessage = {
        type: 'comment',
        data: commentWithAuthor
      };

      clients.forEach((_, clientSocket) => {
        if (clientSocket.readyState === WebSocket.OPEN) {
          clientSocket.send(JSON.stringify(commentMessage));
        }
      });

      res.status(200).json(commentWithAuthor);
    } catch (error) {
      console.error('Error creating comment:', error);
      res.status(500).json({ error: "Failed to create comment" });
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

    console.log('Update project request body:', req.body);
    
    const parsed = updateProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      console.log('Update project validation error:', parsed.error);
      return res.status(400).json({ error: parsed.error.message });
    }

    try {
      const updatedProject = await storage.updateProject(project.id, parsed.data);
      res.json(updatedProject);
    } catch (error) {
      console.error('Error updating project:', error);
      res.status(500).json({ error: 'Failed to update project' });
    }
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

  // Add explicit routes for password reset and email verification to handle direct URL access
  app.get("/reset-password", (req, res, next) => {
    // This ensures the reset password page works when accessed directly
    // The React router will handle the actual routing on the client side
    req.url = "/"; // Redirect to root so SPA routing takes over
    next();
  });

  app.get("/verify-email", (req, res, next) => {
    // This ensures the email verification page works when accessed directly
    // The React router will handle the actual routing on the client side
    req.url = "/"; // Redirect to root so SPA routing takes over
    next();
  });

  return httpServer;
}