# Project Management Platform

## Overview

This is a full-stack project management platform built with Express.js backend and React frontend. The application provides comprehensive project management features including task tracking, sprint planning, team collaboration, and real-time notifications. It's designed for development teams to manage their projects efficiently with role-based access control.

## System Architecture

### Frontend Architecture
- **React 18** with TypeScript for type safety
- **Vite** as the build tool and development server
- **TanStack Query** for server state management and caching
- **React Hook Form** with Zod validation for form handling
- **Wouter** for lightweight client-side routing
- **Tailwind CSS** with **shadcn/ui** components for styling
- **React DnD** for drag-and-drop functionality in task management

### Backend Architecture
- **Express.js** with TypeScript as the web framework
- **Passport.js** with local strategy for authentication
- **Express Sessions** with PostgreSQL store for session management
- **WebSocket** integration for real-time notifications and updates
- **Drizzle ORM** for type-safe database operations
- **Neon Database** (PostgreSQL) for data persistence

### Authentication & Authorization
- Session-based authentication using Passport.js
- Role-based access control (Developer, Manager)
- Secure password hashing using Node.js crypto module
- Protected routes on both frontend and backend

## Key Components

### Database Schema
- **Users**: Authentication and role management with email support
- **Projects**: Project information and ownership
- **Tasks**: Task management with status, priority, and assignments
- **Sprints**: Sprint planning with capacity and velocity tracking
- **Comments**: Task commenting system with mention support
- **Notifications**: Real-time notification system
- **Project Developers**: Many-to-many relationship for team assignments
- **Password Reset Tokens**: Secure token management for password recovery

### Core Features
- **Project Management**: Create, update, and manage projects
- **Sprint Planning**: Plan sprints with capacity, velocity, and goal tracking
- **Task Management**: Create, assign, and track tasks with drag-and-drop functionality
- **Team Collaboration**: Comment system with @mentions and real-time notifications
- **Real-time Updates**: WebSocket-based live updates for comments and notifications
- **Role-based Access**: Different permissions for developers and managers
- **Password Reset**: Secure email-based password recovery with token expiration

### API Structure
- RESTful API design with proper HTTP methods
- Authentication middleware for protected routes
- Real-time WebSocket endpoints for live features
- Comprehensive error handling and validation

## Data Flow

1. **Authentication Flow**: Users login through Passport.js, sessions stored in PostgreSQL
2. **Project Access**: Role-based project access with team member management
3. **Task Management**: CRUD operations with real-time updates via WebSocket
4. **Sprint Planning**: Sprint lifecycle management with capacity tracking
5. **Notifications**: Real-time mention notifications through WebSocket connections
6. **State Management**: TanStack Query handles client-side caching and synchronization

## External Dependencies

### Production Dependencies
- **@neondatabase/serverless**: Neon PostgreSQL database client
- **drizzle-orm**: Type-safe ORM for database operations
- **passport**: Authentication middleware
- **express-session**: Session management
- **ws**: WebSocket implementation
- **@tanstack/react-query**: Server state management
- **@radix-ui/***: Accessible UI component primitives
- **react-dnd**: Drag and drop functionality

### Development Dependencies
- **TypeScript**: Type safety across the stack
- **Vite**: Fast development server and build tool
- **Tailwind CSS**: Utility-first CSS framework
- **ESBuild**: Fast JavaScript bundler for production

## Deployment Strategy

### Cloud Run Deployment
- **Platform**: Google Cloud Run for containerized deployment
- **Build Process**: Vite builds frontend assets, ESBuild bundles server code
- **Environment**: Production environment with NODE_ENV=production
- **Port Configuration**: Server runs on port 5000, external port 80
- **Database**: Neon PostgreSQL with connection pooling

### Development Environment
- **Replit Integration**: Configured for Replit development environment
- **Hot Reload**: Vite provides fast hot module replacement
- **Database Migrations**: Drizzle Kit for schema management
- **Environment Variables**: DATABASE_URL and SESSION_SECRET required

## Recent Changes
- June 26, 2025: Added comprehensive password reset functionality
  - Email-based password reset with secure tokens
  - Password reset token database table with expiration
  - Forgot password and reset password pages
  - Email service integration with Nodemailer
  - Updated authentication flow to support email login
  - Fixed URL generation to use correct Replit domain format
  - Smart URL detection system that works across hosting environments
  - Password reset emails now contain working URLs: workspace--quanglinhitiu.replit.app
  - Added explicit server route for /reset-password to handle direct URL access in Replit hosting environment

## Changelog
- June 25, 2025. Initial setup
- June 26, 2025. Password reset feature implementation

## User Preferences

Preferred communication style: Simple, everyday language.