import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser, forgotPasswordSchema, resetPasswordSchema } from "@shared/schema";
import { sendPasswordResetEmail, sendEmailVerificationEmail } from "./email";
import { createResetPasswordUrl, getBaseUrlFromRequest } from "./utils/url";
import { z } from "zod";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      const user = await storage.getUserByUsername(username);
      if (!user || !(await comparePasswords(password, user.password))) {
        return done(null, false);
      } else {
        return done(null, user);
      }
    }),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id: number, done) => {
    const user = await storage.getUser(id);
    done(null, user);
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      console.log('Registration request received:', { 
        username: req.body.username, 
        email: req.body.email, 
        role: req.body.role 
      });
      
      // Create a simple validation schema for registration that only validates actual fields
      const registrationValidationSchema = z.object({
        username: z.string().min(1, "Username is required"),
        email: z.string().email("Please enter a valid email address").optional(),
        password: z.string()
          .min(8, "Password must be at least 8 characters")
          .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
          .regex(/[a-z]/, "Password must contain at least one lowercase letter")
          .regex(/[0-9]/, "Password must contain at least one number")
          .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
        role: z.enum(["developer", "manager"]),
      });
      
      // Validate the request body using our custom schema
      const validationResult = registrationValidationSchema.safeParse(req.body);
      if (!validationResult.success) {
        console.log('Validation failed:', validationResult.error.issues);
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.issues 
        });
      }

      const existingUser = await storage.getUserByUsername(req.body.username);
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists" });
      }

      // Check if email is provided and already exists
      if (req.body.email) {
        const existingEmail = await storage.getUserByEmail(req.body.email);
        if (existingEmail) {
          return res.status(400).json({ error: "Email already exists" });
        }
      }

      const user = await storage.createUser({
        ...req.body,
        password: await hashPassword(req.body.password),
      });

      // Send email verification if email is provided
      if (req.body.email) {
        try {
          // Generate verification token
          const verificationToken = randomBytes(32).toString('hex');
          const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

          // Save verification token to database
          await storage.createEmailVerificationToken({
            token: verificationToken,
            userId: user.id,
            expiresAt,
            used: false,
            createdAt: new Date(),
          });

          // Send verification email
          const baseUrl = getBaseUrlFromRequest(req);
          const emailResult = await sendEmailVerificationEmail(
            req.body.email,
            verificationToken,
            user.username,
            baseUrl
          );

          if (!emailResult.success) {
            console.error('Failed to send verification email:', emailResult.error);
            // Don't fail registration if email sending fails
          } else {
            console.log('Verification email sent successfully');
          }
        } catch (error) {
          console.error('Error in email verification process:', error);
          // Don't fail registration if email verification setup fails
        }
      }

      req.login(user, (err) => {
        if (err) {
          console.error('Login error after registration:', err);
          return res.status(500).json({ error: "Failed to log in after registration" });
        }
        
        // Remove password from response
        const { password, ...userResponse } = user;
        res.status(201).json(userResponse);
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: "Internal server error during registration" });
    }
  });

  app.post("/api/login", passport.authenticate("local"), (req, res) => {
    res.status(200).json(req.user);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    res.json(req.user);
  });

  // Forgot password endpoint
  app.post("/api/forgot-password", async (req, res) => {
    try {
      const validatedData = forgotPasswordSchema.parse(req.body);
      const { email } = validatedData;

      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Don't reveal if email exists or not for security
        return res.status(200).json({ 
          message: "If an account with that email exists, a password reset link has been sent." 
        });
      }

      // Generate reset token
      const resetToken = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      // Save token to database
      await storage.createPasswordResetToken({
        token: resetToken,
        userId: user.id,
        expiresAt,
        used: false,
        createdAt: new Date(),
      });

      // Determine correct base URL - prioritize actual domain detection
      let baseUrl = getBaseUrlFromRequest(req);
      
      // Debug: log request headers to understand the actual domain
      console.log('Request headers for URL detection:');
      console.log('Host:', req.headers.host);
      console.log('X-Forwarded-Host:', req.headers['x-forwarded-host']);
      console.log('X-Forwarded-Proto:', req.headers['x-forwarded-proto']);
      console.log('Detected base URL:', baseUrl);

      const emailResult = await sendPasswordResetEmail(user.email, resetToken, user.username, baseUrl);
      
      if (!emailResult.success) {
        console.error('Failed to send password reset email:', emailResult.error);
        
        // In development mode, provide the reset token in the console for testing
        if (process.env.NODE_ENV === 'development') {
          const resetUrl = createResetPasswordUrl(resetToken);
          console.log('='.repeat(60));
          console.log('PASSWORD RESET TOKEN (Development Mode):');
          console.log(`User: ${user.username} (${user.email})`);
          console.log(`Reset URL: ${resetUrl}`);
          console.log('='.repeat(60));
        }
        
        // Provide more detailed error messages based on error type
        let userMessage = "Failed to send password reset email. Please try again later.";
        
        if (emailResult.code === 'CONFIG_ERROR') {
          userMessage = "Email service is not configured. Please contact support for assistance.";
        } else if (emailResult.code === 'EAUTH') {
          userMessage = "Email service authentication failed. Please contact support to resolve this issue.";
        } else if (emailResult.error?.includes('Invalid login')) {
          userMessage = "Email service configuration issue. Please contact support for assistance.";
        } else if (emailResult.code === 'ENOTFOUND' || emailResult.code === 'ECONNECTION') {
          userMessage = "Unable to connect to email service. Please check your internet connection and try again.";
        }
        
        // In development, add the reset URL to the response for testing
        const response: any = { 
          message: userMessage,
          technical: process.env.NODE_ENV === 'development' ? emailResult.error : undefined
        };
        
        if (process.env.NODE_ENV === 'development') {
          response.resetUrl = createResetPasswordUrl(resetToken);
          response.devNote = "Email service unavailable. Use the resetUrl above for testing.";
        }
        
        return res.status(500).json(response);
      }

      res.status(200).json({ 
        message: "If an account with that email exists, a password reset link has been sent." 
      });
    } catch (error) {
      console.error('Forgot password error:', error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  // Reset password endpoint
  app.post("/api/reset-password", async (req, res) => {
    try {
      const validatedData = resetPasswordSchema.parse(req.body);
      const { token, password } = validatedData;

      // Find and validate token
      const resetToken = await storage.getPasswordResetToken(token);
      if (!resetToken) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }

      // Check if token is expired
      if (new Date() > resetToken.expiresAt) {
        return res.status(400).json({ message: "Reset token has expired" });
      }

      // Hash new password
      const hashedPassword = await hashPassword(password);

      // Update user password
      await storage.updateUserPassword(resetToken.userId, hashedPassword);

      // Mark token as used
      await storage.markPasswordResetTokenAsUsed(resetToken.id);

      // Clean up expired tokens
      await storage.cleanupExpiredTokens();

      res.status(200).json({ message: "Password has been reset successfully" });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  // Email verification endpoint
  app.get("/api/verify-email", async (req, res) => {
    try {
      const token = req.query.token as string;
      if (!token) {
        return res.status(400).json({ message: "Verification token is required" });
      }

      // Find and validate token
      const verificationToken = await storage.getEmailVerificationToken(token);
      if (!verificationToken) {
        return res.status(400).json({ message: "Invalid or expired verification token" });
      }

      // Check if token is expired
      if (new Date() > verificationToken.expiresAt) {
        return res.status(400).json({ message: "Verification token has expired" });
      }

      // Mark user email as verified
      await storage.markUserEmailAsVerified(verificationToken.userId);

      // Mark token as used
      await storage.markEmailVerificationTokenAsUsed(verificationToken.id);

      // Clean up expired tokens
      await storage.cleanupExpiredVerificationTokens();

      res.status(200).json({ message: "Email has been verified successfully" });
    } catch (error) {
      console.error('Email verification error:', error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  // Resend verification email endpoint
  app.post("/api/resend-verification", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "You must be logged in to resend verification email" });
      }

      const user = req.user;
      if (user.emailVerified) {
        return res.status(400).json({ message: "Email is already verified" });
      }

      if (!user.email) {
        return res.status(400).json({ message: "No email address associated with this account" });
      }

      // Generate new verification token
      const verificationToken = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

      // Save verification token to database
      await storage.createEmailVerificationToken({
        token: verificationToken,
        userId: user.id,
        expiresAt,
        used: false,
        createdAt: new Date(),
      });

      // Send verification email
      const baseUrl = getBaseUrlFromRequest(req);
      const emailResult = await sendEmailVerificationEmail(
        user.email,
        verificationToken,
        user.username,
        baseUrl
      );

      if (!emailResult.success) {
        console.error('Failed to send verification email:', emailResult.error);
        return res.status(500).json({ message: "Failed to send verification email" });
      }

      res.status(200).json({ message: "Verification email has been sent" });
    } catch (error) {
      console.error('Resend verification error:', error);
      res.status(500).json({ message: "Failed to resend verification email" });
    }
  });

  // Test email endpoint for debugging
  app.post("/api/test-email", async (req, res) => {
    try {
      const { testEmailConnection } = await import("./email");
      const result = await testEmailConnection();
      res.json(result);
    } catch (error) {
      console.error('Test email error:', error);
      res.status(500).json({ error: "Failed to test email connection" });
    }
  });
}
