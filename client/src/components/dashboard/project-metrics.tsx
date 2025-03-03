import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp } from "lucide-react";
import { type Task } from "@shared/schema";

interface ProjectMetricsProps {
  projectId: number;
}

export function ProjectMetrics({ projectId }: ProjectMetricsProps) {
  // Fetch project tasks
  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  if (tasksLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  console.log("Tasks data:", tasks);

  // Calculate project progress
  const totalStoryPoints = tasks?.reduce((acc, task) => acc + task.storyPoints, 0) || 0;
  const completedStoryPoints = tasks?.reduce((acc, task) =>
    task.status === "completed" ? acc + task.storyPoints : acc,
    0
  ) || 0;
  const progressPercentage = totalStoryPoints > 0
    ? Math.round((completedStoryPoints / totalStoryPoints) * 100)
    : 0;

  return (
    <div className="grid gap-6">
      {/* Project Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Project Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-2">
            <div className="space-y-1">
              <p className="text-sm font-medium">Story Points Progress</p>
              <p className="text-2xl font-bold">
                {completedStoryPoints} / {totalStoryPoints}
              </p>
            </div>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              {progressPercentage}%
            </Badge>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary" style={{ width: `${progressPercentage}%` }} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}