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
import { Loader2, Plus } from "lucide-react";
import ProjectForm from "./project-form";
import { useState } from "react";

export default function ProjectList({
  selectedProject,
  onSelectProject,
}: {
  selectedProject: Project | null;
  onSelectProject: (project: Project | null) => void;
}) {
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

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
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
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
              <ProjectForm onSuccess={() => setIsDialogOpen(false)} />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="space-y-2">
        {projects?.map((project) => (
          <Button
            key={project.id}
            variant={selectedProject?.id === project.id ? "default" : "outline"}
            className="w-full justify-start"
            onClick={() => onSelectProject(project)}
          >
            {project.name}
          </Button>
        ))}
      </div>
    </div>
  );
}