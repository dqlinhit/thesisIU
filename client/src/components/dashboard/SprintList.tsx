import * as React from "react";
import { useState } from "react";
import { type Sprint } from "@shared/schema";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { TaskList } from "./task-list";
import { useDrop } from 'react-dnd';
import { queryClient } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { Search, Calendar, Target, Users, Zap, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SprintForm } from "./SprintForm";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedSprint, setSelectedSprint] = useState<Sprint | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const { user } = useAuth();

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

  const filteredSprints = sprints.filter(sprint => 
    (sprint.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
     sprint.goal.toLowerCase().includes(searchQuery.toLowerCase())) &&
    (statusFilter === "all" ? true : sprint.status === statusFilter)
  );

  return (
    <div className="space-y-6">
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search sprints..."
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
            <SelectItem value="planned">Planned</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-6">
        {filteredSprints.map((sprint) => (
          <SprintCard 
            key={sprint.id} 
            sprint={sprint} 
            projectId={projectId}
            onEdit={() => {
              setSelectedSprint(sprint);
              setIsEditDialogOpen(true);
            }}
          />
        ))}
      </div>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Sprint</DialogTitle>
          </DialogHeader>
          {selectedSprint && (
            <SprintForm
              projectId={projectId}
              initialData={selectedSprint}
              onSuccess={() => {
                setIsEditDialogOpen(false);
                setSelectedSprint(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface SprintCardProps {
  sprint: Sprint;
  projectId: number;
  onEdit: () => void;
}

function SprintCard({ sprint, projectId, onEdit }: SprintCardProps) {
  const { user } = useAuth();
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
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg">{sprint.name}</CardTitle>
            <Badge className={getStatusColor(sprint.status)}>
              {sprint.status.charAt(0).toUpperCase() + sprint.status.slice(1)}
            </Badge>
          </div>
          {user?.role === "manager" && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onEdit}
            >
              <Edit className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            {format(new Date(sprint.startDate), "MMM d")} -{" "}
            {format(new Date(sprint.endDate), "MMM d, yyyy")}
          </div>

          <div className="flex items-start gap-2">
            <Target className="h-4 w-4 mt-1" />
            <div>
              <div className="text-sm font-medium">Sprint Goal</div>
              <div className="text-sm text-muted-foreground">{sprint.goal}</div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm font-medium mb-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4" />
                <span>Capacity Utilization</span>
              </div>
              <span>{Math.min(100, Math.floor((sprint.velocity || 0) / sprint.capacity * 100))}%</span>
            </div>
            <Progress 
              value={Math.min(100, Math.floor((sprint.velocity || 0) / sprint.capacity * 100))} 
            />
          </div>

          <div className="flex justify-between text-sm">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="font-medium">Capacity:</span>
              <span className="text-muted-foreground">{sprint.capacity} pts</span>
            </div>
            {sprint.velocity && (
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4" />
                <span className="font-medium">Velocity:</span>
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