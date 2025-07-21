
# Project Management Platform

A full-stack project management platform built with Express.js backend and React frontend, designed for development teams to manage projects efficiently with role-based access control.

## 🚀 Features

### Core Functionality
- **Role-based Authentication**: Manager and Developer roles with different permissions
- **Project Management**: Multi-project support with team member management
- **Sprint Planning**: Create, manage, and track sprints with velocity metrics
- **Task Management**: Drag-and-drop task board with priority and story points
- **Real-time Collaboration**: WebSocket-powered notifications and live updates
- **Team Communication**: Comment system with @mentions

### Technical Highlights
- **Type Safety**: End-to-end TypeScript with Zod validation
- **Modern UI**: Responsive design with Tailwind CSS and shadcn/ui components
- **State Management**: TanStack Query for efficient server state management
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Real-time**: WebSocket integration for live notifications

## 🛠 Tech Stack

### Frontend
- **React 18** with TypeScript
- **Vite** for fast development and building
- **TanStack Query** for server state management
- **React Hook Form** + Zod for form validation
- **Wouter** for lightweight routing
- **Tailwind CSS** + **shadcn/ui** for styling
- **React DnD** for drag-and-drop functionality

### Backend
- **Express.js** with TypeScript
- **Passport.js** for authentication
- **WebSocket (ws)** for real-time features
- **Drizzle ORM** for database operations
- **Neon Database** (PostgreSQL)
- **Express Sessions** with PostgreSQL store

## 📦 Getting Started

### Prerequisites
- Node.js 18+ 
- A Neon Database account (or PostgreSQL database)

### Installation

1. **Clone or fork this repository**

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory:
   ```env
   DATABASE_URL=your_neon_database_connection_string
   SESSION_SECRET=your_session_secret_key
   NODE_ENV=development
   ```

4. **Set up the database**
   ```bash
   npm run db:push
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

The application will be available at `http://localhost:5000`

## 🏗 Project Structure

```
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/         # Route components
│   │   ├── hooks/         # Custom React hooks
│   │   └── lib/           # Utility functions
├── server/                # Express.js backend
│   ├── routes.ts          # API route definitions
│   ├── auth.ts           # Authentication logic
│   ├── db.ts             # Database configuration
│   └── index.ts          # Server entry point
├── shared/               # Shared TypeScript types
└── package.json
```

## 🎯 User Roles & Permissions

### Manager Role
- Create and manage projects
- Add/remove team members
- Create and manage sprints
- Create and assign tasks
- Set task priorities and story points
- Lock/unlock sprints

### Developer Role
- View assigned projects and tasks
- Update task status
- Move tasks between sprints
- Add comments and @mention team members
- View project and sprint metrics

## 🚀 Deployment

### On Replit
1. Fork this template or import your repository
2. Set up your environment variables in the Secrets tab
3. The application will automatically deploy on port 5000

### Manual Deployment
1. **Build the application**
   ```bash
   npm run build
   ```

2. **Start the production server**
   ```bash
   npm start
   ```

## 📊 Database Schema

The application uses the following main entities:
- **Users**: Authentication and role management
- **Projects**: Project information and ownership
- **Sprints**: Sprint planning with locking mechanism
- **Tasks**: Task details with priority and story points
- **Comments**: Task collaboration and communication
- **Notifications**: Real-time user notifications

## 🔧 Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build the application for production
- `npm start` - Start the production server
- `npm run check` - Run TypeScript type checking
- `npm run db:push` - Push database schema changes

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run type checking: `npm run check`
5. Test your changes locally
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License. See the [Terms of Service](./client/src/pages/terms-of-service.tsx) and [Privacy Policy](./client/src/pages/privacy-policy.tsx) for more information.

## 🆘 Support

If you encounter any issues or have questions:
1. Check the existing issues in the repository
2. Create a new issue with a detailed description
3. Include steps to reproduce any bugs

---

**Happy Project Managing! 🎉**
