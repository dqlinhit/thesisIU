import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { type Task } from "@shared/schema";
import { Loader2, Search, CheckCircle2, Circle, AlertCircle, Edit, GripVertical, ArrowUpCircle } from "lucide-react";
import { useDrag } from 'react-dnd';
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { TaskForm } from "./task-form";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface TaskListProps {
  projectId: number;
  sprintId: number | null;
  droppable?: boolean;
}

export function TaskList({ projectId, sprintId, droppable = true }: TaskListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const filteredTasks = tasks
    ?.filter(task => sprintId === null ? !task.sprintId : task.sprintId === sprintId)
    .filter(task =>
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter(task => statusFilter === "all" ? true : task.status === statusFilter)
    || [];

  if (!tasks?.length) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        {sprintId === null ? "No tasks in backlog" : "No tasks in this sprint"}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-4 flex-col sm:flex-row">
        <div className="flex-1 relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="todo">To Do</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        {filteredTasks.map((task) => (
          <DraggableTaskCard
            key={task.id}
            task={task}
            projectId={projectId}
            isDraggable={droppable}
            onEdit={() => {
              setSelectedTask(task);
              setIsEditDialogOpen(true);
            }}
          />
        ))}
      </div>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
          </DialogHeader>
          {selectedTask && (
            <TaskForm
              projectId={projectId}
              initialData={selectedTask}
              onSuccess={() => {
                setIsEditDialogOpen(false);
                setSelectedTask(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface DraggableTaskCardProps {
  task: Task;
  projectId: number;
  isDraggable: boolean;
  onEdit: () => void;
}

function getStatusIcon(status: Task['status']) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case 'in_progress':
      return <AlertCircle className="h-4 w-4 text-yellow-500" />;
    default:
      return <Circle className="h-4 w-4 text-gray-500" />;
  }
}

function getStatusColor(status: Task['status']) {
  switch (status) {
    case 'completed':
      return 'bg-green-500/10 text-green-500';
    case 'in_progress':
      return 'bg-yellow-500/10 text-yellow-500';
    default:
      return 'bg-gray-500/10 text-gray-500';
  }
}

function DraggableTaskCard({ task, projectId, isDraggable, onEdit }: DraggableTaskCardProps) {
  const { user } = useAuth();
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

  const canEdit = user?.role === "manager" || task.assigneeId === user?.id;

  return (
    <div
      ref={drag}
      style={{ opacity: isDragging ? 0.5 : 1 }}
      className={`${isDraggable ? 'cursor-move group' : ''}`}
    >
      <Card className="hover:border-primary transition-colors">
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 flex-1">
                {isDraggable && (
                  <GripVertical className="h-5 w-5 text-muted-foreground/40 invisible group-hover:visible mt-1" />
                )}
                <div className="space-y-1 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-medium text-sm flex-1">{task.title}</h4>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge variant="secondary" className="font-medium">
                        <ArrowUpCircle className="h-3 w-3 mr-1" />
                        {task.storyPoints} pts
                      </Badge>
                      {canEdit && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEdit();
                              }}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Edit task</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {task.description}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 items-center text-sm">
              {task.dueDate && (
                <div className="flex items-center gap-1 text-muted-foreground">
                  <CalendarIcon className="h-4 w-4" />
                  Due: {format(new Date(task.dueDate), "MMM d, yyyy")}
                </div>
              )}
              <Select
                value={task.status}
                onValueChange={updateTaskStatus}
              >
                <SelectTrigger className={`h-7 px-2 ${getStatusColor(task.status)}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">
                    <div className="flex items-center gap-2">
                      <Circle className="h-4 w-4" />
                      To Do
                    </div>
                  </SelectItem>
                  <SelectItem value="in_progress">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      In Progress
                    </div>
                  </SelectItem>
                  <SelectItem value="completed">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      Completed
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}