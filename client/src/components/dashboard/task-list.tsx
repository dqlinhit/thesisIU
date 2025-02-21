import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { type Task } from "@shared/schema";
import { Loader2, Search, CheckCircle2, Circle, AlertCircle, Edit } from "lucide-react";
import { useDrag, useDrop } from 'react-dnd';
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { TaskForm } from "./task-form";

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
  const [tasks, setTasks] = useState<Task[]>([]);

  const { data: fetchedTasks, isLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
    onSuccess: (data) => {
      const sortedTasks = [...data]
        .filter(task => sprintId === null ? !task.sprintId : task.sprintId === sprintId)
        .sort((a, b) => a.order - b.order);
      setTasks(sortedTasks);
    }
  });

  const moveTask = async (dragIndex: number, hoverIndex: number) => {
    if (!sprintId) return;

    const newTasks = [...tasks];
    const [removed] = newTasks.splice(dragIndex, 1);
    newTasks.splice(hoverIndex, 0, removed);
    setTasks(newTasks);

    try {
      await apiRequest(
        "POST",
        `/api/sprints/${sprintId}/reorder`,
        { taskIds: newTasks.map(task => task.id) }
      );

      queryClient.invalidateQueries({ 
        queryKey: [`/api/projects/${projectId}/tasks`]
      });
    } catch (error) {
      console.error("Error reordering tasks:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const filteredTasks = tasks
    .filter(task => 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .filter(task => statusFilter === "all" ? true : task.status === statusFilter)
    || [];

  if (!filteredTasks.length) {
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        {sprintId === null ? "No tasks in backlog" : "No tasks in this sprint"}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full">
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

      <div className="space-y-2">
        {filteredTasks.map((task, index) => (
          <DraggableTaskCard
            key={task.id}
            task={task}
            index={index}
            projectId={projectId}
            isDraggable={droppable}
            onEdit={() => {
              setSelectedTask(task);
              setIsEditDialogOpen(true);
            }}
            onMove={moveTask}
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
  index: number;
  projectId: number;
  isDraggable: boolean;
  onEdit: () => void;
  onMove: (dragIndex: number, hoverIndex: number) => void;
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

function DraggableTaskCard({ task, index, projectId, isDraggable, onEdit, onMove }: DraggableTaskCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  const [{ isDragging }, drag] = useDrag({
    type: 'TASK',
    item: { id: task.id, index },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
    canDrag: () => isDraggable,
  });

  const [, drop] = useDrop({
    accept: 'TASK',
    hover: (item: { id: number; index: number }, monitor) => {
      if (!ref.current) return;

      const dragIndex = item.index;
      const hoverIndex = index;

      if (dragIndex === hoverIndex) return;

      const hoverBoundingRect = ref.current.getBoundingClientRect();
      const hoverMiddleY = (hoverBoundingRect.bottom - hoverBoundingRect.top) / 2;
      const clientOffset = monitor.getClientOffset();
      const hoverClientY = clientOffset!.y - hoverBoundingRect.top;

      if (dragIndex < hoverIndex && hoverClientY < hoverMiddleY) return;
      if (dragIndex > hoverIndex && hoverClientY > hoverMiddleY) return;

      onMove(dragIndex, hoverIndex);
      item.index = hoverIndex;
    },
  });

  drag(drop(ref));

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
      ref={ref}
      style={{ opacity: isDragging ? 0.5 : 1 }}
      className={`${isDraggable ? 'cursor-move' : ''}`}
    >
      <Card className="hover:border-primary transition-colors">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {getStatusIcon(task.status)}
              <h4 className="font-medium text-sm">{task.title}</h4>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{task.storyPoints} pts</Badge>
              {canEdit && (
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
              )}
            </div>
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