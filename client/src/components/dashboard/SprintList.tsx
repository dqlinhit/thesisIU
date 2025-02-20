import * as React from "react";
import { type Sprint } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { TaskList } from "./task-list";
import { useDrop } from 'react-dnd';
import { queryClient } from "@/lib/queryClient";

interface SprintListProps {
  projectId: number;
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

export function SprintList({ projectId }: SprintListProps) {
  const { data: sprints, isLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!sprints?.length) {
    return (
      <Card className="h-32 flex items-center justify-center">
        <CardContent>
          <p className="text-muted-foreground">No sprints found. Create your first sprint to get started!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {sprints.map((sprint) => (
        <SprintCard key={sprint.id} sprint={sprint} projectId={projectId} />
      ))}
    </div>
  );
}

interface SprintCardProps {
  sprint: Sprint;
  projectId: number;
}

function SprintCard({ sprint, projectId }: SprintCardProps) {
  const [{ isOver }, drop] = useDrop({
    accept: 'TASK',
    drop: async (item: { id: number }) => {
      try {
        const response = await fetch(`/api/tasks/${item.id}/assign-sprint`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sprintId: sprint.id }),
        });

        if (!response.ok) throw new Error('Failed to assign task to sprint');

        // Invalidate relevant queries
        queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
        queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
      } catch (error) {
        console.error('Error assigning task to sprint:', error);
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
    }),
  });

  return (
    <Card ref={drop} className={`${isOver ? 'border-primary' : ''}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{sprint.name}</CardTitle>
          <Badge className={getStatusColor(sprint.status)}>
            {sprint.status.charAt(0).toUpperCase() + sprint.status.slice(1)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            {format(new Date(sprint.startDate), "MMM d")} -{" "}
            {format(new Date(sprint.endDate), "MMM d, yyyy")}
          </div>

          <div>
            <div className="text-sm font-medium">Goal</div>
            <div className="text-sm text-muted-foreground">{sprint.goal}</div>
          </div>

          <div>
            <div className="flex justify-between text-sm font-medium mb-2">
              <span>Capacity Utilization</span>
              <span>{Math.min(100, Math.floor((sprint.velocity || 0) / sprint.capacity * 100))}%</span>
            </div>
            <Progress 
              value={Math.min(100, Math.floor((sprint.velocity || 0) / sprint.capacity * 100))} 
            />
          </div>

          <div className="flex justify-between text-sm">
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

          <div className="mt-4">
            <div className="text-sm font-medium mb-2">Sprint Tasks</div>
            <TaskList 
              projectId={projectId} 
              sprintId={sprint.id}
              droppable={false}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}