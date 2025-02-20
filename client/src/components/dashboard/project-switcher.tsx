import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { type Project } from "@shared/schema";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";

interface ProjectSwitcherProps {
  currentProjectId: number;
}

export default function ProjectSwitcher({ currentProjectId }: ProjectSwitcherProps) {
  const [, setLocation] = useLocation();
  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  if (isLoading) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }

  return (
    <Select
      value={currentProjectId.toString()}
      onValueChange={(value) => setLocation(`/projects/${value}`)}
    >
      <SelectTrigger className="w-[200px]">
        <SelectValue>
          {projects?.find((p) => p.id === currentProjectId)?.name}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {projects?.map((project) => (
          <SelectItem key={project.id} value={project.id.toString()}>
            {project.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
