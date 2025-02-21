import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { type Task } from "@shared/schema";
import { Loader2 } from "lucide-react";
import { useDrag } from 'react-dnd';
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface TaskListProps {
  projectId: number;
  sprintId: number | null;
  droppable?: boolean;
}

export function TaskList({ projectId, sprintId, droppable = true }: TaskListProps) {
  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
    staleTime: 0, // Ensure we always get fresh data
    cacheTime: 0  // Don't cache the results
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Filter tasks based on sprintId, ensuring null check is correct
  const filteredTasks = tasks?.filter(task => {
    if (sprintId === null) {
      return task.sprintId === null;
    }
    return task.sprintId === sprintId;
  }) || [];

  if (!filteredTasks.length) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        {sprintId === null ? "No tasks in backlog" : "No tasks in this sprint"}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {filteredTasks.map((task) => (
        <DraggableTaskCard
          key={task.id}
          task={task}
          projectId={projectId}
          isDraggable={droppable}
        />
      ))}
    </div>
  );
}

interface DraggableTaskCardProps {
  task: Task;
  projectId: number;
  isDraggable: boolean;
}

function DraggableTaskCard({ task, projectId, isDraggable }: DraggableTaskCardProps) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'TASK',
    item: { id: task.id },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
    canDrag: () => isDraggable,
  }));

  const updateTaskStatus = async (status: Task['status']) => {
    try {
      await apiRequest("PATCH", `/api/tasks/${task.id}/status`, { status });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
    } catch (error) {
      console.error('Error updating task status:', error);
    }
  };

  return (
    <div
      ref={drag}
      style={{ opacity: isDragging ? 0.5 : 1 }}
      className={`${isDraggable ? 'cursor-move' : ''}`}
    >
      <Card className="hover:border-primary transition-colors">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-sm">{task.title}</h4>
            <Badge variant="secondary">{task.storyPoints} pts</Badge>
          </div>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {task.description}
          </p>
          <Select
            value={task.status}
            onValueChange={updateTaskStatus}
          >
            <SelectTrigger className="w-full h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
    </div>
  );
}