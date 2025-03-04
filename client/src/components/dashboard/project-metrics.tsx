import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, Users, TrendingDown, Activity, List } from "lucide-react";
import { type Task, type User, type Sprint } from "@shared/schema";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, LineChart, Line } from "recharts";
import { eachDayOfInterval, format, isWithinInterval, startOfDay, subMonths } from "date-fns";
import { useMemo } from "react";

interface ProjectMetricsProps {
  projectId: number;
}

export function ProjectMetrics({ projectId }: ProjectMetricsProps) {
  // Existing queries
  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  const { data: developers, isLoading: developersLoading } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  const { data: sprints, isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  // New query for historical sprint data (last 6 months)
  const { data: historicalSprints, isLoading: historicalSprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints/historical`],
    select: (data) => {
      const sixMonthsAgo = subMonths(new Date(), 6);
      console.log("Historical sprints data:", data); // Added console log
      const filteredSprints = data.filter(sprint => new Date(sprint.endDate) >= sixMonthsAgo);
      console.log("Filtered historical sprints:", filteredSprints); // Added console log
      return filteredSprints;
    },
  });

  const isLoading = tasksLoading || developersLoading || sprintsLoading || historicalSprintsLoading;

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
  }).filter(data => data.total > 0) || [];

  // Calculate velocity data
  const velocityData = useMemo(() => {
    if (!historicalSprints?.length || !tasks?.length) {
      console.log('No historical data available:', { 
        sprints: historicalSprints?.length, 
        tasks: tasks?.length 
      });
      return [];
    }

    return historicalSprints
      .filter(sprint => sprint.status === 'completed')  // Only include completed sprints
      .map(sprint => {
        const sprintTasks = tasks.filter(task => task.sprintId === sprint.id);
        const completedPoints = sprintTasks
          .filter(task => task.status === 'completed')
          .reduce((sum, task) => sum + task.storyPoints, 0);

        console.log('Sprint velocity data:', {
          sprintName: sprint.name,
          tasksCount: sprintTasks.length,
          completedPoints
        });

        return {
          name: sprint.name,
          velocity: completedPoints,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [historicalSprints, tasks]);

  // Calculate priority distribution
  const priorityData = [
    { name: "High", value: tasks?.filter(task => task.priority === "high").length || 0 },
    { name: "Medium", value: tasks?.filter(task => task.priority === "medium").length || 0 },
    { name: "Low", value: tasks?.filter(task => task.priority === "low").length || 0 },
  ];

  // Calculate burndown data
  const getBurndownData = () => {
    if (!activeSprint) return [];

    const sprintStart = new Date(activeSprint.startDate);
    const sprintEnd = new Date(activeSprint.endDate);
    const today = startOfDay(new Date());

    // Get all days in the sprint
    const sprintDays = eachDayOfInterval({ start: sprintStart, end: sprintEnd });

    // Calculate ideal burndown (straight line from total to 0)
    const idealBurndownPerDay = totalStoryPoints / sprintDays.length;

    // Calculate actual burndown for each day
    return sprintDays.map((date, index) => {
      const isInFuture = date > today;
      const idealRemaining = Math.max(0, totalStoryPoints - (idealBurndownPerDay * index));

      // For actual burndown, only calculate up to today
      let actualRemaining = null;
      if (!isInFuture) {
        const completedTasksAtDate = sprintTasks.filter(task =>
          task.status === 'completed' &&
          new Date(task.completedAt || today) <= date
        );
        const completedPoints = completedTasksAtDate.reduce((sum, task) => sum + task.storyPoints, 0);
        actualRemaining = totalStoryPoints - completedPoints;
      }

      return {
        date: format(date, 'MMM d'),
        ideal: Math.round(idealRemaining),
        actual: actualRemaining !== null ? Math.round(actualRemaining) : null,
      };
    });
  };

  const burndownData = getBurndownData();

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
    ideal: {
      label: "Ideal Burndown",
      theme: { light: "#94a3b8", dark: "#94a3b8" },
    },
    actual: {
      label: "Actual Burndown",
      theme: { light: "#3b82f6", dark: "#3b82f6" },
    },
    velocity: {
      label: "Velocity",
      theme: { light: "#8b5cf6", dark: "#8b5cf6" },
    },
    high: {
      label: "High Priority",
      theme: { light: "#ef4444", dark: "#ef4444" },
    },
    medium: {
      label: "Medium Priority",
      theme: { light: "#f97316", dark: "#f97316" },
    },
    low: {
      label: "Low Priority",
      theme: { light: "#10b981", dark: "#10b981" },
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

      {/* Sprint Burndown Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5" />
            Sprint Burndown
            {activeSprint && (
              <Badge variant="outline" className="ml-2">
                {activeSprint.name}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeSprint ? (
            <div className="h-[300px]">
              <ChartContainer config={chartConfig}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={burndownData}
                    margin={{ top: 20, right: 30, bottom: 20, left: 30 }}
                  >
                    <XAxis
                      dataKey="date"
                      tick={{ fill: 'var(--foreground)' }}
                    />
                    <YAxis
                      tick={{ fill: 'var(--foreground)' }}
                      label={{
                        value: 'Remaining Story Points',
                        angle: -90,
                        position: 'insideLeft',
                        fill: 'var(--foreground)',
                      }}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Line
                      type="linear"
                      dataKey="ideal"
                      name="ideal"
                      stroke="var(--color-ideal)"
                      strokeDasharray="4 4"
                    />
                    <Line
                      type="linear"
                      dataKey="actual"
                      name="actual"
                      stroke="var(--color-actual)"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartContainer>
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No active sprint selected. Set a sprint as active to view burndown chart.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Team Velocity Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Team Velocity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ChartContainer config={chartConfig}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={velocityData}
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
                      value: 'Story Points Completed',
                      angle: -90,
                      position: 'insideLeft',
                      fill: 'var(--foreground)',
                    }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="velocity"
                    name="velocity"
                    fill="var(--color-velocity)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>
        </CardContent>
      </Card>

      {/* Task Priority Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <List className="h-5 w-5" />
            Task Priority Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ChartContainer config={chartConfig}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={priorityData}
                  margin={{ top: 20, right: 30, bottom: 20, left: 30 }}
                >
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'var(--foreground)' }}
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
                  <Bar
                    dataKey="value"
                    name={(entry) => entry.name.toLowerCase()}
                    fill={(entry) => `var(--color-${entry.name.toLowerCase()})`}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>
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