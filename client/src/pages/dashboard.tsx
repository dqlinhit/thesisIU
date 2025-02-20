import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import ProjectList from "@/components/dashboard/project-list";
import TaskList from "@/components/dashboard/task-list";
import { useState } from "react";
import { type Project } from "@shared/schema";

export default function Dashboard() {
  const { user, logoutMutation } = useAuth();
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold">Project Manager</h1>
            <span className="text-sm text-muted-foreground">
              Logged in as {user?.username} ({user?.role})
            </span>
          </div>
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
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid md:grid-cols-[300px_1fr] gap-8">
          <Card>
            <CardContent className="p-4">
              <ProjectList
                selectedProject={selectedProject}
                onSelectProject={setSelectedProject}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              {selectedProject ? (
                <TaskList project={selectedProject} />
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Select a project to view tasks
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
