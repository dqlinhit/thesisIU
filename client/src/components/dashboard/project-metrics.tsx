import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, Users } from "lucide-react";
import { type Task, type User, type Sprint } from "@shared/schema";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from "recharts";

interface ProjectMetricsProps {
  projectId: number;
}

export function ProjectMetrics({ projectId }: ProjectMetricsProps) {
  // Fetch project tasks
  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  // Fetch project developers
  const { data: developers, isLoading: developersLoading } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  // Fetch sprints to get active sprint
  const { data: sprints, isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  const isLoading = tasksLoading || developersLoading || sprintsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Get the active sprint
  const activeSprint = sprints?.find(sprint => sprint.status === "active");

  // Filter tasks for active sprint
  const sprintTasks = tasks?.filter(task => activeSprint && task.sprintId === activeSprint.id) || [];

  // Calculate project progress for active sprint
  const totalStoryPoints = sprintTasks.reduce((acc, task) => acc + task.storyPoints, 0);
  const completedStoryPoints = sprintTasks.reduce((acc, task) =>
    task.status === "completed" ? acc + task.storyPoints : acc,
    0
  );
  const progressPercentage = totalStoryPoints > 0
    ? Math.round((completedStoryPoints / totalStoryPoints) * 100)
    : 0;

  // Calculate task distribution data for active sprint
  const taskDistributionData = developers?.map(dev => {
    const assignedTasks = sprintTasks.filter(task => task.assigneeId === dev.id);
    return {
      name: dev.username,
      total: assignedTasks.length,
      completed: assignedTasks.filter(task => task.status === 'completed').length,
      in_progress: assignedTasks.filter(task => task.status === 'in_progress').length,
      todo: assignedTasks.filter(task => task.status === 'todo').length,
    };
  }).filter(data => data.total > 0) || []; // Only show developers with assigned tasks

  // Chart configuration
  const chartConfig = {
    completed: {
      label: "Completed",
      theme: { light: "#22c55e", dark: "#22c55e" },
    },
    in_progress: {
      label: "In Progress",
      theme: { light: "#eab308", dark: "#eab308" },
    },
    todo: {
      label: "To Do",
      theme: { light: "#94a3b8", dark: "#94a3b8" },
    },
  };

  return (
    <div className="grid gap-6">
      {/* Project Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Sprint Progress
            {activeSprint && (
              <Badge variant="outline" className="ml-2">
                {activeSprint.name}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeSprint ? (
            <>
              <div className="flex items-center justify-between mb-2">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Story Points Progress</p>
                  <p className="text-2xl font-bold">
                    {completedStoryPoints} / {totalStoryPoints}
                  </p>
                </div>
                <Badge variant="secondary" className="text-lg px-3 py-1">
                  {progressPercentage}%
                </Badge>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary" style={{ width: `${progressPercentage}%` }} />
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No active sprint selected. Set a sprint as active to view progress.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Task Distribution by Assignee */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Sprint Task Distribution
            {activeSprint && (
              <Badge variant="outline" className="ml-2">
                {activeSprint.name}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeSprint ? (
            taskDistributionData.length > 0 ? (
              <div className="h-[300px]">
                <ChartContainer config={chartConfig}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={taskDistributionData}
                      margin={{ top: 20, right: 30, bottom: 40, left: 30 }}
                    >
                      <XAxis
                        dataKey="name"
                        tick={{ fill: 'var(--foreground)' }}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis
                        tick={{ fill: 'var(--foreground)' }}
                        label={{
                          value: 'Number of Tasks',
                          angle: -90,
                          position: 'insideLeft',
                          fill: 'var(--foreground)',
                        }}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar
                        dataKey="completed"
                        stackId="stack"
                        fill="var(--color-completed)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="in_progress"
                        stackId="stack"
                        fill="var(--color-in_progress)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="todo"
                        stackId="stack"
                        fill="var(--color-todo)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-4">
                No tasks assigned in the active sprint.
              </p>
            )
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No active sprint selected. Set a sprint as active to view task distribution.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}