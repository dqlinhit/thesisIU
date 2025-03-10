import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { type Task, type User } from "@shared/schema";
import { Loader2, Search, CheckCircle2, Circle, AlertCircle, Edit, GripVertical, ArrowUpCircle, User as UserIcon } from "lucide-react";
import { useDrag } from 'react-dnd';
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { TaskForm } from "./task-form";
import { format, parseISO, isValid } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CommentSection } from "./comment-section";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { MessageSquare } from "lucide-react";

interface Sprint {
  id: number;
  locked: boolean;
  status: string; // Added status field
}

interface TaskListProps {
  projectId: number;
  sprintId: number | null;
  droppable?: boolean;
  sprint?: Sprint;
  personalView?: boolean;
}

export function TaskList({ projectId, sprintId, droppable = true, sprint, personalView = false }: TaskListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const { user } = useAuth();

  // Add sprints query to get active sprint
  const { data: sprints, isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  const { data: developers, isLoading: developersLoading } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  const isLoading = tasksLoading || developersLoading || sprintsLoading;

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Get active sprint
  const activeSprint = sprints?.find(s => s.status === "active");

  // Sort function for tasks
  const sortTasks = (a: Task, b: Task) => {
    // First sort by due date (null dates come last)
    if (a.dueDate && b.dueDate) {
      const dateA = new Date(a.dueDate);
      const dateB = new Date(b.dueDate);
      if (isValid(dateA) && isValid(dateB)) {
        const dateDiff = dateA.getTime() - dateB.getTime();
        if (dateDiff !== 0) return dateDiff;
      }
    } else if (a.dueDate) {
      return -1; // a has due date, b doesn't
    } else if (b.dueDate) {
      return 1; // b has due date, a doesn't
    }

    // Then sort by status priority
    const statusPriority = {
      completed: 2,
      in_progress: 1,
      todo: 0
    };
    return statusPriority[a.status as keyof typeof statusPriority] -
           statusPriority[b.status as keyof typeof statusPriority];
  };

  const filteredTasks = tasks
    ?.filter(task => {
      if (!task) return false;

      // For personal view, show tasks:
      // 1. Assigned to current user
      // 2. In active sprint only
      if (personalView) {
        return (
          task.assigneeId === user?.id &&
          task.sprintId === activeSprint?.id
        );
      }

      // For regular view (backlog or sprint board)
      if (sprintId === null ? task.sprintId !== null : task.sprintId !== sprintId) {
        return false;
      }

      // Apply search filter
      if (!task.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !task.description.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }

      // Apply status filter
      if (statusFilter !== "all" && task.status !== statusFilter) {
        return false;
      }

      return true;
    })
    .sort(sortTasks) || [];

  if (!tasks?.length) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        {personalView
          ? "No tasks assigned to you in the active sprint"
          : (sprintId === null ? "No tasks in backlog" : "No tasks in this sprint")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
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
          <SelectTrigger className="w-[180px]">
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
            isDraggable={droppable && (!sprint?.locked)}
            onEdit={() => {
              setSelectedTask(task);
              setIsEditDialogOpen(true);
            }}
            developers={developers || []}
            sprint={sprint}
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
              developers={developers}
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
  developers: User[];
  sprint?: Sprint;
}

const updateTaskStatus = async (taskId: number, status: Task['status'], projectId: number) => {
  try {
    const response = await apiRequest(
      'PATCH',
      `/api/tasks/${taskId}/status`,
      { 
        status,
        // Only set completedAt when marking as completed
        completedAt: status === 'completed' ? new Date().toISOString() : null
      }
    );

    if (!response.ok) throw new Error('Failed to update task status');

    // Invalidate queries to refresh data
    queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
    queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
    queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints/historical`] });
  } catch (error) {
    console.error('Error updating task status:', error);
  }
};

function DraggableTaskCard({ task, projectId, isDraggable, onEdit, developers, sprint }: DraggableTaskCardProps) {
  const { user } = useAuth();
  const [{ isDragging }, drag] = useDrag(() => ({
    type: 'TASK',
    item: { id: task.id },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
    canDrag: () => isDraggable && (!sprint?.locked),
  }));
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);

  const moveToBacklog = async () => {
    if (sprint?.locked) return;

    try {
      const response = await fetch(`/api/tasks/${task.id}/assign-sprint`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sprintId: null }),
      });

      if (!response.ok) throw new Error('Failed to move task to backlog');

      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
    } catch (error) {
      console.error('Error moving task to backlog:', error);
    }
  };

  const canEdit = user?.role === "manager" || task.assigneeId === user?.id;
  const assignee = developers.find(dev => dev.id === task.assigneeId);

  const getStatusIcon = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'in_progress':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default:
        return <Circle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500/10 text-green-500';
      case 'in_progress':
        return 'bg-yellow-500/10 text-yellow-500';
      default:
        return 'bg-gray-500/10 text-gray-500';
    }
  };

  return (
    <div
      ref={drag}
      style={{ opacity: isDragging ? 0.5 : 1 }}
      className={`${isDraggable ? 'cursor-move group' : ''}`}
    >
      <Card className="hover:border-primary transition-colors">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            {isDraggable && (
              <GripVertical className="h-5 w-5 text-muted-foreground/40 invisible group-hover:visible mt-1 flex-shrink-0" />
            )}

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-base truncate">{task.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {task.description}
                  </p>
                </div>
                {canEdit && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit();
                    }}
                    disabled={sprint?.locked}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={task.status}
                  onValueChange={(newStatus) => updateTaskStatus(task.id, newStatus as Task['status'], projectId)}
                  disabled={sprint?.locked}
                >
                  <SelectTrigger className={`h-7 px-2 w-[130px] ${getStatusColor(task.status)}`}>
                    <SelectValue>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(task.status)}
                        <span className="capitalize">{task.status.replace('_', ' ')}</span>
                      </div>
                    </SelectValue>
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

                <Badge variant="secondary" className="font-medium">
                  <ArrowUpCircle className="h-3 w-3 mr-1" />
                  {task.storyPoints} pts
                </Badge>

                {task.dueDate && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge variant="outline" className="font-normal">
                        <CalendarIcon className="h-3 w-3 mr-1" />
                        {format(new Date(task.dueDate), "MMM d")}
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent>
                      Due: {format(new Date(task.dueDate), "MMMM d, yyyy")}
                    </TooltipContent>
                  </Tooltip>
                )}

                {sprint && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={moveToBacklog}
                    disabled={sprint.locked}
                    className="ml-auto"
                  >
                    Move to Backlog
                  </Button>
                )}

                <div className="ml-auto flex items-center gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs bg-primary/10">
                      {assignee ? assignee.username.charAt(0).toUpperCase() : <UserIcon className="h-4 w-4" />}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-muted-foreground">
                    {assignee?.username || 'Unassigned'}
                  </span>
                </div>
              </div>

              {/* Add Comments Section */}
              <Collapsible open={isCommentsOpen} onOpenChange={setIsCommentsOpen}>
                <div className="flex items-center justify-end mt-4">
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MessageSquare className="h-4 w-4 mr-2" />
                      Comments
                    </Button>
                  </CollapsibleTrigger>
                </div>
                <CollapsibleContent className="mt-4">
                  <CommentSection taskId={task.id} />
                </CollapsibleContent>
              </Collapsible>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}