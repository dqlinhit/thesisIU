import { useQuery } from "@tanstack/react-query";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import { Loader2, Clock, CheckCircle2, TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { type Task, type Sprint } from "@shared/schema";

interface ProjectMetricsProps {
  projectId: number;
}

export function ProjectMetrics({ projectId }: ProjectMetricsProps) {
  // Fetch project tasks
  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  // Fetch sprints for velocity data
  const { data: sprints, isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
  });

  const isLoading = tasksLoading || sprintsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Calculate project progress
  const totalStoryPoints = tasks?.reduce((acc, task) => acc + task.storyPoints, 0) || 0;
  const completedStoryPoints = tasks?.reduce((acc, task) => 
    task.status === 'completed' ? acc + task.storyPoints : acc, 0) || 0;
  const progressPercentage = totalStoryPoints > 0 
    ? Math.round((completedStoryPoints / totalStoryPoints) * 100) 
    : 0;

  // Calculate task status distribution for pie chart
  const taskStatusData = [
    { name: 'todo', value: tasks?.filter(t => t.status === 'todo').length || 0, label: 'To Do' },
    { name: 'in_progress', value: tasks?.filter(t => t.status === 'in_progress').length || 0, label: 'In Progress' },
    { name: 'completed', value: tasks?.filter(t => t.status === 'completed').length || 0, label: 'Completed' },
  ];

  // Calculate sprint velocity data
  const velocityData = sprints
    ?.filter(sprint => sprint.status === 'completed')
    .map(sprint => ({
      name: sprint.name,
      velocity: sprint.velocity || 0,
      planned: sprint.capacity,
    }))
    .slice(-5) || [];

  // Chart configuration
  const chartConfig = {
    todo: {
      label: "To Do",
      theme: { light: "#94a3b8", dark: "#94a3b8" },
    },
    in_progress: {
      label: "In Progress",
      theme: { light: "#eab308", dark: "#eab308" },
    },
    completed: {
      label: "Completed",
      theme: { light: "#22c55e", dark: "#22c55e" },
    },
    velocity: {
      label: "Actual Velocity",
      theme: { light: "#22c55e", dark: "#22c55e" },
    },
    planned: {
      label: "Planned Capacity",
      theme: { light: "#94a3b8", dark: "#94a3b8" },
    },
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Project Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Project Progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-2">
            <div className="space-y-1">
              <p className="text-sm font-medium">Story Points Progress</p>
              <p className="text-2xl font-bold">
                {completedStoryPoints} / {totalStoryPoints}
              </p>
            </div>
            <Badge
              variant="secondary"
              className="text-lg px-3 py-1"
            >
              {progressPercentage}%
            </Badge>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary"
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Task Status Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" />
            Task Status Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[250px] flex items-center justify-center">
            <ChartContainer config={chartConfig}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                  <Pie
                    data={taskStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    nameKey="name"
                    label={({ name, value, percent }) => 
                      `${chartConfig[name as keyof typeof chartConfig].label}: ${value} (${(percent * 100).toFixed(0)}%)`
                    }
                    labelLine={false}
                  >
                    {taskStatusData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={`var(--color-${entry.name})`}
                      />
                    ))}
                  </Pie>
                  <ChartTooltip 
                    content={
                      <ChartTooltipContent 
                        formatter={(value, name) => [value, chartConfig[name as keyof typeof chartConfig].label]}
                      />
                    } 
                  />
                </PieChart>
              </ResponsiveContainer>
            </ChartContainer>
          </div>
        </CardContent>
      </Card>

      {/* Sprint Velocity Trend */}
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Sprint Velocity Trend
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ChartContainer config={chartConfig}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={velocityData}
                  margin={{ top: 20, right: 30, bottom: 20, left: 30 }}
                >
                  <XAxis 
                    dataKey="name"
                    tick={{ fill: 'var(--foreground)' }}
                  />
                  <YAxis
                    tick={{ fill: 'var(--foreground)' }}
                    label={{ 
                      value: 'Story Points',
                      angle: -90,
                      position: 'insideLeft',
                      fill: 'var(--foreground)'
                    }}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="planned"
                    name="planned"
                    fill="var(--color-planned)"
                    radius={[4, 4, 0, 0]}
                  />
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
    </div>
  );
}