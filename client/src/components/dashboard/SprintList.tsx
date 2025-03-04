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
import { Search, Calendar, Target, Users, Zap, Edit, Lock, Unlock, Star } from "lucide-react";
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
import { compareDesc } from "date-fns";

interface SprintListProps {
  projectId: number;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case "active":
      return "bg-green-500/10 text-green-500";
    case "completed":
      return "bg-blue-500/10 text-blue-500";
    default:
      return "bg-yellow-500/10 text-yellow-500";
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

  const toggleActiveSprint = async (sprintId: number, currentStatus: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/sprints/${sprintId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status: currentStatus === "active" ? "planned" : "active" 
        }),
      });

      if (!response.ok) throw new Error('Failed to toggle sprint status');

      // If activating this sprint, deactivate all other sprints
      if (currentStatus !== "active") {
        const otherActiveSprints = sprints.filter(s => s.status === "active" && s.id !== sprintId);
        await Promise.all(
          otherActiveSprints.map(sprint =>
            fetch(`/api/projects/${projectId}/sprints/${sprint.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: "planned" }),
            })
          )
        );
      }

      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
    } catch (error) {
      console.error('Error toggling sprint status:', error);
    }
  };

  const sortSprints = (a: Sprint, b: Sprint) => {
    // First, sort by status priority
    const statusPriority = {
      active: 0,
      planned: 1,
      completed: 2
    };

    const statusDiff = statusPriority[a.status as keyof typeof statusPriority] - 
                      statusPriority[b.status as keyof typeof statusPriority];
    if (statusDiff !== 0) return statusDiff;

    // Then by start date (newer first)
    const dateDiff = compareDesc(new Date(a.startDate), new Date(b.startDate));
    if (dateDiff !== 0) return dateDiff;

    // Finally by name
    return a.name.localeCompare(b.name);
  };

  const filteredSprints = sprints
    .sort(sortSprints)
    .filter(sprint =>
      (sprint.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sprint.goal.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (statusFilter === "all" ? true : sprint.status === statusFilter)
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10 pb-4">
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
          <SelectTrigger className="w-full sm:w-[180px]">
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

      <div className="grid gap-6">
        {filteredSprints.map((sprint) => (
          <SprintCard
            key={sprint.id}
            sprint={sprint}
            projectId={projectId}
            onEdit={() => {
              setSelectedSprint(sprint);
              setIsEditDialogOpen(true);
            }}
            onToggleActive={() => toggleActiveSprint(sprint.id, sprint.status)}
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
  onToggleActive: () => void;
}

function SprintCard({ sprint, projectId, onEdit, onToggleActive }: SprintCardProps) {
  const { user } = useAuth();
  const [{ isOver }, drop] = useDrop({
    accept: 'TASK',
    drop: async (item: { id: number }) => {
      // Don't allow dropping if sprint is locked
      if (sprint.locked) return;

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
      isOver: monitor.isOver() && !sprint.locked,
    }),
  });

  const toggleLock = async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}/sprints/${sprint.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked: !sprint.locked }),
      });

      if (!response.ok) throw new Error('Failed to toggle sprint lock');

      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
    } catch (error) {
      console.error('Error toggling sprint lock:', error);
    }
  };

  return (
    <Card
      ref={drop}
      className={`${isOver ? 'border-primary ring-2 ring-primary/20' : ''} transition-all`}
    >
      <CardHeader className="pb-0">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-2">
              <CardTitle className="text-xl truncate">{sprint.name}</CardTitle>
              <Badge className={`${getStatusColor(sprint.status)} capitalize`}>
                {sprint.status}
              </Badge>
              {sprint.locked && (
                <Badge variant="secondary">
                  <Lock className="h-3 w-3 mr-1" />
                  Locked
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4 flex-shrink-0" />
              <span>
                {format(new Date(sprint.startDate), "MMM d")} -{" "}
                {format(new Date(sprint.endDate), "MMM d, yyyy")}
              </span>
            </div>
          </div>
          {user?.role === "manager" && (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => onToggleActive()}
                disabled={sprint.status === "completed" || sprint.locked}
                title={sprint.status === "active" ? "Deactivate Sprint" : "Set as Active Sprint"}
              >
                <Star className={`h-4 w-4 ${sprint.status === "active" ? "fill-yellow-500 text-yellow-500" : ""}`} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={toggleLock}
                title={sprint.locked ? "Unlock Sprint" : "Lock Sprint"}
              >
                {sprint.locked ? (
                  <Unlock className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={onEdit}
                disabled={sprint.locked}
              >
                <Edit className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="grid gap-6">
        <div className="space-y-4">
          <div className="flex items-start gap-2">
            <Target className="h-4 w-4 mt-1 flex-shrink-0" />
            <div>
              <div className="text-sm font-medium">Sprint Goal</div>
              <div className="text-sm text-muted-foreground">{sprint.goal}</div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="text-sm font-medium">Capacity:</span>
              <span className="text-sm text-muted-foreground">{sprint.capacity} pts</span>
            </div>
            {sprint.velocity !== undefined && (
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4" />
                <span className="text-sm font-medium">Velocity:</span>
                <span className="text-sm text-muted-foreground">{sprint.velocity} pts</span>
              </div>
            )}
          </div>

          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium">Progress</span>
              <span>{Math.min(100, Math.floor((sprint.velocity || 0) / sprint.capacity * 100))}%</span>
            </div>
            <Progress
              value={Math.min(100, Math.floor((sprint.velocity || 0) / sprint.capacity * 100))}
              className="h-2"
            />
          </div>
        </div>

        <div>
          <div className="text-sm font-medium mb-3">Sprint Tasks</div>
          <div className="bg-muted/40 rounded-lg p-4">
            <TaskList
              projectId={projectId}
              sprintId={sprint.id}
              droppable={false}
              sprint={sprint}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}