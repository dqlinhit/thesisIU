import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  Users, 
  TrendingUp, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  BarChart3,
  UserPlus,
  Settings,
  Activity,
  Target,
  UserMinus,
  MoreHorizontal
} from "lucide-react";
import { type Task, type User, type Sprint } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TeamManagementProps {
  projectId: number;
}

export function TeamManagement({ projectId }: TeamManagementProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedDeveloper, setSelectedDeveloper] = useState<string>("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const { data: teamMembers = [], isLoading: membersLoading } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  const { data: tasks = [], isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  const { data: sprints = [], isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  const { data: allDevelopers = [], isLoading: allDevsLoading } = useQuery<User[]>({
    queryKey: ['/api/developers'],
  });

  const activeSprint = useMemo(() => 
    sprints.find(sprint => sprint.status === 'active'),
    [sprints]
  );

  const teamStats = useMemo(() => {
    const stats = teamMembers.map(member => {
      const memberTasks = tasks.filter(task => task.assigneeId === member.id);
      const completedTasks = memberTasks.filter(task => task.status === 'completed');
      const inProgressTasks = memberTasks.filter(task => task.status === 'in_progress');
      const todoTasks = memberTasks.filter(task => task.status === 'todo');
      
      const totalStoryPoints = memberTasks.reduce((sum, task) => sum + task.storyPoints, 0);
      const completedStoryPoints = completedTasks.reduce((sum, task) => sum + task.storyPoints, 0);
      
      const completionRate = memberTasks.length > 0 ? Math.round((completedTasks.length / memberTasks.length) * 100) : 0;
      
      // Calculate velocity (completed story points in active sprint)
      const sprintTasks = activeSprint 
        ? memberTasks.filter(task => task.sprintId === activeSprint.id && task.status === 'completed')
        : [];
      const currentVelocity = sprintTasks.reduce((sum, task) => sum + task.storyPoints, 0);

      return {
        ...member,
        totalTasks: memberTasks.length,
        completedTasks: completedTasks.length,
        inProgressTasks: inProgressTasks.length,
        todoTasks: todoTasks.length,
        totalStoryPoints,
        completedStoryPoints,
        completionRate,
        currentVelocity,
        workload: inProgressTasks.length + todoTasks.length,
      };
    });

    return stats.sort((a, b) => b.completionRate - a.completionRate);
  }, [teamMembers, tasks, activeSprint]);

  const projectOverview = useMemo(() => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const inProgressTasks = tasks.filter(task => task.status === 'in_progress').length;
    const totalStoryPoints = tasks.reduce((sum, task) => sum + task.storyPoints, 0);
    const completedStoryPoints = tasks.filter(task => task.status === 'completed')
      .reduce((sum, task) => sum + task.storyPoints, 0);

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      totalStoryPoints,
      completedStoryPoints,
      completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    };
  }, [tasks]);

  if (membersLoading || tasksLoading || sprintsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const getInitials = (username: string) => {
    return username.substring(0, 2).toUpperCase();
  };

  const getWorkloadColor = (workload: number) => {
    if (workload === 0) return "text-muted-foreground";
    if (workload <= 3) return "text-green-600";
    if (workload <= 6) return "text-yellow-600";
    return "text-red-600";
  };

  const availableDevelopers = allDevelopers.filter(
    dev => !teamMembers.some(member => member.id === dev.id)
  );

  // Mutation to add team member
  const addTeamMember = useMutation({
    mutationFn: async (developerId: number) => {
      const currentDeveloperIds = teamMembers.map(member => member.id);
      const updatedDeveloperIds = [...currentDeveloperIds, developerId];
      
      const res = await apiRequest("PATCH", `/api/projects/${projectId}`, {
        developerIds: updatedDeveloperIds
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/developers`] });
      setSelectedDeveloper("");
      setIsAddDialogOpen(false);
      toast({
        title: "Success",
        description: "Team member added successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation to remove team member
  const removeTeamMember = useMutation({
    mutationFn: async (developerId: number) => {
      const updatedDeveloperIds = teamMembers
        .filter(member => member.id !== developerId)
        .map(member => member.id);
      
      const res = await apiRequest("PATCH", `/api/projects/${projectId}`, {
        developerIds: updatedDeveloperIds
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/developers`] });
      toast({
        title: "Success",
        description: "Team member removed successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAddMember = () => {
    if (selectedDeveloper) {
      addTeamMember.mutate(parseInt(selectedDeveloper));
    }
  };

  return (
    <div className="space-y-6">
      {/* Project Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Project Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{teamMembers.length}</div>
              <div className="text-sm text-muted-foreground">Team Members</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{projectOverview.totalTasks}</div>
              <div className="text-sm text-muted-foreground">Total Tasks</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{projectOverview.completedTasks}</div>
              <div className="text-sm text-muted-foreground">Completed Tasks</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{projectOverview.completionRate}%</div>
              <div className="text-sm text-muted-foreground">Completion Rate</div>
            </div>
          </div>
          
          <Separator className="my-4" />
          
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Project Progress</span>
              <span>{projectOverview.completedStoryPoints} / {projectOverview.totalStoryPoints} story points</span>
            </div>
            <Progress 
              value={projectOverview.totalStoryPoints > 0 
                ? (projectOverview.completedStoryPoints / projectOverview.totalStoryPoints) * 100 
                : 0
              } 
              className="h-2"
            />
          </div>
        </CardContent>
      </Card>

      {/* Team Actions */}
      {user?.role === "manager" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Team Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button disabled={availableDevelopers.length === 0}>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Add Team Member
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Team Member</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Select value={selectedDeveloper} onValueChange={setSelectedDeveloper}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a developer to add" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableDevelopers.map((dev) => (
                          <SelectItem key={dev.id} value={dev.id.toString()}>
                            {dev.username} ({dev.role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {availableDevelopers.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        All available developers are already on this team.
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setIsAddDialogOpen(false);
                          setSelectedDeveloper("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button 
                        onClick={handleAddMember}
                        disabled={!selectedDeveloper || addTeamMember.isPending}
                      >
                        {addTeamMember.isPending ? "Adding..." : "Add Member"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Team Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {teamStats.map((member) => (
          <Card key={member.id} className="relative">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {getInitials(member.username)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold truncate">{member.username}</h4>
                  <Badge variant="outline" className="text-xs">
                    {member.role}
                  </Badge>
                </div>
                {user?.role === "manager" && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => removeTeamMember.mutate(member.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        disabled={removeTeamMember.isPending}
                      >
                        <UserMinus className="h-4 w-4 mr-2" />
                        Remove from team
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </CardHeader>
            
            <CardContent className="space-y-4">
              {/* Task Distribution */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Task Progress</span>
                  <span>{member.completedTasks} / {member.totalTasks}</span>
                </div>
                <Progress value={member.completionRate} className="h-2" />
                <div className="text-xs text-muted-foreground text-center">
                  {member.completionRate}% completion rate
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span>Completed: {member.completedTasks}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-yellow-600" />
                  <span>In Progress: {member.inProgressTasks}</span>
                </div>
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-blue-600" />
                  <span>To Do: {member.todoTasks}</span>
                </div>
                <div className={`flex items-center gap-2 ${getWorkloadColor(member.workload)}`}>
                  <Activity className="h-4 w-4" />
                  <span>Workload: {member.workload}</span>
                </div>
              </div>

              {/* Story Points */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Story Points</span>
                  <span>{member.completedStoryPoints} / {member.totalStoryPoints}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Target className="h-4 w-4 text-purple-600" />
                  <span>Sprint Velocity: {member.currentVelocity} pts</span>
                </div>
              </div>

              {/* Performance Indicator */}
              <div className="pt-2 border-t">
                <div className="flex items-center justify-between text-sm">
                  <span>Performance</span>
                  <Badge 
                    variant={member.completionRate >= 80 ? "default" : member.completionRate >= 60 ? "secondary" : "outline"}
                  >
                    {member.completionRate >= 80 ? "Excellent" : 
                     member.completionRate >= 60 ? "Good" : 
                     member.completionRate >= 40 ? "Average" : "Needs Focus"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Team Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Team Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-lg font-semibold text-green-600">
                {teamStats.filter(member => member.completionRate >= 80).length}
              </div>
              <div className="text-sm text-muted-foreground">High Performers</div>
            </div>
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-lg font-semibold text-yellow-600">
                {Math.round(teamStats.reduce((sum, member) => sum + member.workload, 0) / teamStats.length)}
              </div>
              <div className="text-sm text-muted-foreground">Avg. Workload</div>
            </div>
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="text-lg font-semibold text-blue-600">
                {Math.round(teamStats.reduce((sum, member) => sum + member.currentVelocity, 0))}
              </div>
              <div className="text-sm text-muted-foreground">Team Sprint Velocity</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}