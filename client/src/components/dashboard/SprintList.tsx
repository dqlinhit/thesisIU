import * as React from "react";
import { type Sprint } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

interface SprintListProps {
  projectId: number;
}

export function SprintList({ projectId }: SprintListProps) {
  const { data: sprints, isLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  if (isLoading) {
    return <div>Loading sprints...</div>;
  }

  if (!sprints?.length) {
    return <div>No sprints found. Create your first sprint to get started!</div>;
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-500";
      case "completed":
        return "bg-blue-500";
      default:
        return "bg-yellow-500";
    }
  };

  const calculateProgress = (sprint: Sprint) => {
    // For now, return a random progress value between 0-100
    // This should be calculated based on completed story points / total story points
    return Math.floor(Math.random() * 100);
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {sprints.map((sprint) => (
        <Card key={sprint.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{sprint.name}</CardTitle>
              <Badge className={getStatusColor(sprint.status)}>
                {sprint.status.charAt(0).toUpperCase() + sprint.status.slice(1)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">
                {format(new Date(sprint.startDate), "MMM d")} -{" "}
                {format(new Date(sprint.endDate), "MMM d, yyyy")}
              </div>

              <div className="mt-2">
                <div className="text-sm font-medium">Goal</div>
                <div className="text-sm text-muted-foreground">{sprint.goal}</div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-sm font-medium">
                  <span>Progress</span>
                  <span>{calculateProgress(sprint)}%</span>
                </div>
                <Progress value={calculateProgress(sprint)} className="mt-2" />
              </div>

              <div className="mt-2 flex justify-between text-sm">
                <div>
                  <span className="font-medium">Capacity:</span>{" "}
                  <span className="text-muted-foreground">{sprint.capacity} pts</span>
                </div>
                {sprint.velocity && (
                  <div>
                    <span className="font-medium">Velocity:</span>{" "}
                    <span className="text-muted-foreground">{sprint.velocity} pts</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}