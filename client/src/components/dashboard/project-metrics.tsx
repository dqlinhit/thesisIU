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
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { Loader2, Clock, CheckCircle2, TrendingUp } from "lucide-react";
import { format } from "date-fns";

interface ProjectMetricsProps {
  projectId: number;
}

export function ProjectMetrics({ projectId }: ProjectMetricsProps) {
  // Fetch project tasks
  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: [`/api/projects/${projectId}/tasks`],
  });

  // Fetch sprints for velocity data
  const { data: sprints, isLoading: sprintsLoading } = useQuery({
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
    { name: 'To Do', value: tasks?.filter(t => t.status === 'todo').length || 0 },
    { name: 'In Progress', value: tasks?.filter(t => t.status === 'in_progress').length || 0 },
    { name: 'Completed', value: tasks?.filter(t => t.status === 'completed').length || 0 },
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

  // Colors for the pie chart
  const COLORS = ['#94a3b8', '#eab308', '#22c55e'];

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
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={taskStatusData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, percent }) => 
                    `${name}: ${(percent * 100).toFixed(0)}%`
                  }
                >
                  {taskStatusData.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={COLORS[index % COLORS.length]} 
                    />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltipContent />} />
                <Legend content={<ChartLegendContent />} />
              </PieChart>
            </ResponsiveContainer>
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
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={velocityData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip content={<ChartTooltipContent />} />
                <Legend content={<ChartLegendContent />} />
                <Bar 
                  dataKey="planned" 
                  fill="#94a3b8" 
                  name="Planned Capacity" 
                />
                <Bar 
                  dataKey="velocity" 
                  fill="#22c55e" 
                  name="Actual Velocity" 
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
