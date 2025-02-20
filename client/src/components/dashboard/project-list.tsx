import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { type Project } from "@shared/schema";
import { Loader2, Plus, Edit } from "lucide-react";
import ProjectForm from "./project-form";
import ProjectEditForm from "./project-edit-form";
import { useState } from "react";

export default function ProjectList({
  onSelectProject,
}: {
  onSelectProject: (project: Project) => void;
}) {
  const { user } = useAuth();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Projects</h2>
        {user?.role === "manager" && (
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                New Project
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Project</DialogTitle>
              </DialogHeader>
              <ProjectForm onSuccess={() => setIsCreateDialogOpen(false)} />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="space-y-2">
        {projects?.map((project) => (
          <div key={project.id} className="flex items-center gap-2">
            <Button
              variant="outline"
              className="flex-1 justify-start"
              onClick={() => onSelectProject(project)}
            >
              {project.name}
            </Button>
            {user?.role === "manager" && user.id === project.ownerId && (
              <Dialog
                open={isEditDialogOpen && selectedProject?.id === project.id}
                onOpenChange={(open) => {
                  setIsEditDialogOpen(open);
                  if (!open) setSelectedProject(null);
                }}
              >
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedProject(project)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Project</DialogTitle>
                  </DialogHeader>
                  {selectedProject && (
                    <ProjectEditForm
                      project={selectedProject}
                      onSuccess={() => {
                        setIsEditDialogOpen(false);
                        setSelectedProject(null);
                      }}
                    />
                  )}
                </DialogContent>
              </Dialog>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}