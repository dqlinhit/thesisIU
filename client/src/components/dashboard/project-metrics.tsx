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

// Add interface for velocity data
interface VelocityDataPoint {
  name: string;
  velocity: number;
}

export function ProjectMetrics({ projectId }: ProjectMetricsProps) {
  // Keep existing queries...
  const { data: tasks = [], isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  const { data: developers = [], isLoading: developersLoading } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  const { data: sprints = [], isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  const { data: historicalSprints = [], isLoading: historicalSprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints/historical`],
  });

  // Keep existing memoized values...
  const activeSprint = useMemo(() =>
    sprints.find(sprint => sprint.status === "active"),
    [sprints]
  );

  const sprintTasks = useMemo(() =>
    tasks.filter(task => activeSprint && task.sprintId === activeSprint.id),
    [tasks, activeSprint]
  );

  // Refactor velocity data calculation
  const velocityData: VelocityDataPoint[] = useMemo(() => {
    const sixMonthsAgo = subMonths(new Date(), 6);
    const completedSprints = historicalSprints.filter(sprint =>
      sprint.status === 'completed' && new Date(sprint.endDate) >= sixMonthsAgo
    );

    console.log('Historical Sprints:', historicalSprints);
    console.log('Completed Sprints:', completedSprints);

    const data = completedSprints.map(sprint => {
      const sprintTasks = tasks.filter(task => task.sprintId === sprint.id);
      const completedPoints = sprintTasks
        .filter(task => task.status === 'completed')
        .reduce((sum, task) => sum + task.storyPoints, 0);

      console.log('Sprint Velocity Data:', {
        sprintId: sprint.id,
        sprintName: sprint.name,
        tasksCount: sprintTasks.length,
        completedTasksCount: sprintTasks.filter(task => task.status === 'completed').length,
        completedPoints
      });

      return {
        name: sprint.name,
        velocity: completedPoints
      };
    });

    const sortedData = data.sort((a, b) => a.name.localeCompare(b.name));
    console.log('Final Velocity Data:', sortedData);

    return sortedData;
  }, [historicalSprints, tasks]);

  const { totalStoryPoints, completedStoryPoints, progressPercentage } = useMemo(() => {
    const total = sprintTasks.reduce((acc, task) => acc + task.storyPoints, 0);
    const completed = sprintTasks.reduce((acc, task) =>
      task.status === "completed" ? acc + task.storyPoints : acc,
      0
    );
    return {
      totalStoryPoints: total,
      completedStoryPoints: completed,
      progressPercentage: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  }, [sprintTasks]);

  const taskDistributionData = useMemo(() =>
    developers.map(dev => {
      const assignedTasks = sprintTasks.filter(task => task.assigneeId === dev.id);
      return {
        name: dev.username,
        total: assignedTasks.length,
        completed: assignedTasks.filter(task => task.status === 'completed').length,
        in_progress: assignedTasks.filter(task => task.status === 'in_progress').length,
        todo: assignedTasks.filter(task => task.status === 'todo').length,
      };
    }).filter(data => data.total > 0),
    [developers, sprintTasks]
  );

  const priorityData = useMemo(() => [
    { name: "High", value: tasks.filter(task => task.priority === "high").length, fill: "var(--color-high)" },
    { name: "Medium", value: tasks.filter(task => task.priority === "medium").length, fill: "var(--color-medium)" },
    { name: "Low", value: tasks.filter(task => task.priority === "low").length, fill: "var(--color-low)" },
  ], [tasks]);

  const burndownData = useMemo(() => {
    if (!activeSprint) return [];

    const sprintStart = new Date(activeSprint.startDate);
    const sprintEnd = new Date(activeSprint.endDate);
    const today = startOfDay(new Date());

    const sprintDays = eachDayOfInterval({ start: sprintStart, end: sprintEnd });
    const idealBurndownPerDay = totalStoryPoints / sprintDays.length;

    return sprintDays.map((date, index) => {
      const isInFuture = date > today;
      const idealRemaining = Math.max(0, totalStoryPoints - (idealBurndownPerDay * index));

      let actualRemaining = null;
      if (!isInFuture) {
        const completedTasksAtDate = sprintTasks.filter(task =>
          task.status === 'completed' &&
          task.completedAt &&
          new Date(task.completedAt) <= date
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
  }, [activeSprint, sprintTasks, totalStoryPoints]);

  const isLoading = tasksLoading || developersLoading || sprintsLoading || historicalSprintsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
      label: "Story Points Completed",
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
    <div className="space-y-6">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Team Velocity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {velocityData.length > 0 ? (
                <ChartContainer config={chartConfig}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={velocityData}
                      margin={{ top: 20, right: 30, bottom: 40, left: 30 }}
                      barCategoryGap="20%"
                      maxBarSize={60}
                    >
                      <XAxis
                        dataKey="name"
                        tick={{ fill: 'var(--foreground)', fontSize: 12 }}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                        interval={0}
                      />
                      <YAxis
                        tick={{ fill: 'var(--foreground)', fontSize: 12 }}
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
                        fill="var(--color-velocity)"
                        name="Story Points"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  No completed sprints data available for velocity tracking
                </div>
              )}
            </div>
          </CardContent>
        </Card>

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
                    barCategoryGap="25%"
                    maxBarSize={80}
                  >
                    <XAxis
                      dataKey="name"
                      tick={{ fill: 'var(--foreground)', fontSize: 12 }}
                      interval={0}
                    />
                    <YAxis
                      tick={{ fill: 'var(--foreground)', fontSize: 12 }}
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
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartContainer>
            </div>
          </CardContent>
        </Card>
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
                        barCategoryGap="20%"
                        maxBarSize={50}
                      >
                        <XAxis
                          dataKey="name"
                          tick={{ fill: 'var(--foreground)', fontSize: 12 }}
                          angle={-45}
                          textAnchor="end"
                          height={60}
                          interval={0}
                        />
                        <YAxis
                          tick={{ fill: 'var(--foreground)', fontSize: 12 }}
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
                          radius={[0, 0, 0, 0]}
                        />
                        <Bar
                          dataKey="in_progress"
                          stackId="stack"
                          fill="var(--color-in_progress)"
                          radius={[0, 0, 0, 0]}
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
    </div>
  );
}