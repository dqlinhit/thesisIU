import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { LogOut, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { type Project, type User } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useParams, useLocation } from "wouter";
import ProjectSwitcher from "@/components/dashboard/project-switcher";
import { SprintList } from "@/components/dashboard/SprintList";
import { SprintForm } from "@/components/dashboard/SprintForm";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { TaskList } from "@/components/dashboard/task-list";
import { TaskForm } from "@/components/dashboard/task-form";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProjectMetrics } from "@/components/dashboard/project-metrics";
import { Separator } from "@/components/ui/separator";
import { NotificationsPanel } from "@/components/dashboard/notifications-panel";
import { TeamManagement } from "@/components/dashboard/team-management";
import { useState } from "react";

export default function ProjectDetail() {
  const { user, logoutMutation } = useAuth();
  const params = useParams();
  const [, setLocation] = useLocation();
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [isSprintDialogOpen, setIsSprintDialogOpen] = useState(false);

  // Validate and parse projectId
  const projectId = params.projectId ? parseInt(params.projectId) : null;

  if (!projectId || isNaN(projectId)) {
    setLocation("/");
    return null;
  }

  const { data: project, isLoading, error } = useQuery<Project>({
    queryKey: [`/api/projects/${projectId}`],
  });

  // Fetch developers list
  const { data: developers } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !project) {
    setLocation("/");
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              className="font-semibold"
              onClick={() => setLocation("/")}
            >
              Project Manager
            </Button>
            <ProjectSwitcher currentProjectId={projectId} />
            <span className="text-sm text-muted-foreground">
              Logged in as {user?.username} ({user?.role})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsPanel />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Card>
          <CardContent className="p-6">
            <Tabs defaultValue="dashboard">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
                <TabsTrigger value="backlog">Backlog & Sprint Board</TabsTrigger>
                <TabsTrigger value="team">Team</TabsTrigger>
                <TabsTrigger value="retrospective">Retrospective</TabsTrigger>
              </TabsList>

              <TabsContent value="dashboard" className="mt-6">
                <div className="space-y-8">
                  {/* Personal View Section */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Personal View</h3>
                    <div className="grid gap-6">
                      <Card>
                        <CardHeader>
                          <CardTitle>My Tasks</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <TooltipProvider>
                            <DndProvider backend={HTML5Backend}>
                              <TaskList 
                                projectId={projectId} 
                                sprintId={null} 
                                droppable={false}
                                personalView={true}
                              />
                            </DndProvider>
                          </TooltipProvider>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  <Separator />

                  {/* Team View Section */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Team View</h3>
                    <div className="grid gap-6">
                      <ProjectMetrics projectId={projectId} />
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="backlog" className="mt-6">
                <TooltipProvider>
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">Sprint Management</h3>
                      <div className="flex gap-2">
                        {user?.role === "manager" && (
                          <>
                            <Dialog open={isTaskDialogOpen} onOpenChange={setIsTaskDialogOpen}>
                              <DialogTrigger asChild>
                                <Button size="sm">
                                  <Plus className="h-4 w-4 mr-2" />
                                  New Task
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Create New Task</DialogTitle>
                                </DialogHeader>
                                <TaskForm 
                                  projectId={projectId} 
                                  developers={developers}
                                  onSuccess={() => setIsTaskDialogOpen(false)}
                                />
                              </DialogContent>
                            </Dialog>
                            <Dialog open={isSprintDialogOpen} onOpenChange={setIsSprintDialogOpen}>
                              <DialogTrigger asChild>
                                <Button size="sm">
                                  <Plus className="h-4 w-4 mr-2" />
                                  New Sprint
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Create New Sprint</DialogTitle>
                                </DialogHeader>
                                <SprintForm 
                                  projectId={projectId}
                                  onSuccess={() => setIsSprintDialogOpen(false)}
                                />
                              </DialogContent>
                            </Dialog>
                          </>
                        )}
                      </div>
                    </div>

                    <DndProvider backend={HTML5Backend}>
                      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
                        <div className="lg:col-span-2">
                          <Card>
                            <CardHeader>
                              <CardTitle>Backlog</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <TaskList projectId={projectId} sprintId={null} droppable />
                            </CardContent>
                          </Card>
                        </div>

                        <div className="lg:col-span-5">
                          <SprintList projectId={projectId} />
                        </div>
                      </div>
                    </DndProvider>
                  </div>
                </TooltipProvider>
              </TabsContent>

              <TabsContent value="team" className="mt-6">
                <TeamManagement projectId={projectId} />
              </TabsContent>

              <TabsContent value="retrospective" className="mt-6">
                <h3 className="text-lg font-semibold mb-4">Project Retrospective</h3>
                <p className="text-muted-foreground">Retrospective tools coming soon.</p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}