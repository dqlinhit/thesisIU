import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { type Task } from "@shared/schema";
import { Loader2, User2 } from "lucide-react";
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
import { cn } from "@/lib/utils";

interface TaskListProps {
  projectId: number;
  sprintId: number | null;
  droppable?: boolean;
}

export function TaskList({ projectId, sprintId, droppable = true }: TaskListProps) {
  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
    staleTime: 0,
    gcTime: 0
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const filteredTasks = tasks?.filter(task => {
    if (sprintId === null) {
      return task.sprintId === null;
    }
    return task.sprintId === sprintId;
  }) || [];

  if (!filteredTasks.length) {
    return (
      <div className="text-sm text-muted-foreground text-center py-8 border-2 border-dashed rounded-lg">
        {sprintId === null ? "No tasks in backlog" : "No tasks in this sprint"}
        <p className="text-xs mt-1">Drag tasks here or create new ones</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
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

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case "todo":
        return "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20";
      case "in_progress":
        return "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20";
      case "completed":
        return "bg-green-500/10 text-green-500 hover:bg-green-500/20";
      default:
        return "";
    }
  };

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
      className={cn(
        "transition-all duration-200",
        isDraggable && "cursor-move hover:scale-[1.02]"
      )}
    >
      <Card className="hover:border-primary/50">
        <CardContent className="p-4">
          <div className="space-y-3">
            {/* Task Header */}
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-medium text-sm flex-1">{task.title}</h4>
              <Badge variant="secondary" className="shrink-0">
                {task.storyPoints} pts
              </Badge>
            </div>

            {/* Task Description */}
            <p className="text-sm text-muted-foreground line-clamp-2">
              {task.description}
            </p>

            {/* Task Footer */}
            <div className="flex items-center justify-between pt-2">
              {/* Assignee */}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <User2 className="h-4 w-4" />
                <span>ID: {task.assigneeId}</span>
              </div>

              {/* Status Select */}
              <Select
                value={task.status}
                onValueChange={updateTaskStatus}
              >
                <SelectTrigger className={cn(
                  "h-7 w-[130px] text-xs",
                  getStatusColor(task.status)
                )}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">To Do</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}