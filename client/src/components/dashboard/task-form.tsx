import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { insertTaskSchema, type Task, type User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, ArrowUpCircle, ArrowRightCircle, ArrowDownCircle } from "lucide-react";
import { DialogClose } from "@radix-ui/react-dialog";
import { z } from "zod";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

type FormValues = z.infer<typeof insertTaskSchema>;

interface TaskFormProps {
  projectId: number;
  initialData?: Task;
  onSuccess?: () => void;
}

export function TaskForm({ projectId, initialData, onSuccess }: TaskFormProps) {
  const { toast } = useToast();
  const isEditMode = !!initialData;

  // Get project developers to populate assignee dropdown
  const { data: developers, isLoading: loadingDevelopers } = useQuery<User[]>({
    queryKey: [`/api/projects/${projectId}/developers`],
  });

  console.log('Initializing form with values:', {
    projectId,
    initialData,
    isEditMode
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(insertTaskSchema),
    defaultValues: {
      title: initialData?.title ?? "",
      description: initialData?.description ?? "",
      status: initialData?.status ?? "todo",
      projectId,
      assigneeId: initialData?.assigneeId ?? undefined,
      storyPoints: initialData?.storyPoints ?? 0,
      dueDate: initialData?.dueDate ?? null,
      priority: initialData?.priority ?? "medium",
      sprintId: initialData?.sprintId ?? null,
    },
  });

  const createTask = useMutation({
    mutationFn: async (data: FormValues) => {
      console.log('Creating task with data:', data);
      try {
        const res = await apiRequest(
          "POST",
          `/api/projects/${projectId}/tasks`,
          data
        );
        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.message || 'Failed to create task');
        }
        const result = await res.json();
        console.log('Create task API response:', result);
        return result;
      } catch (error) {
        console.error('Create task API error:', error);
        throw error;
      }
    },
  });

  const updateTask = useMutation({
    mutationFn: async (data: FormValues) => {
      console.log('Updating task with data:', data);
      try {
        const res = await apiRequest(
          "PATCH",
          `/api/tasks/${initialData!.id}`,
          data
        );
        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.message || 'Failed to update task');
        }
        const result = await res.json();
        console.log('Update task API response:', result);
        return result;
      } catch (error) {
        console.error('Update task API error:', error);
        throw error;
      }
    },
  });

  const invalidateQueries = () => {
    queryClient.invalidateQueries({
      queryKey: [`/api/projects/${projectId}/tasks`],
    });
    queryClient.invalidateQueries({
      queryKey: [`/api/projects/${projectId}/sprints`],
    });
  };

  const handleSubmit = async (values: FormValues) => {
    console.log('Form submitted with values:', values);
    try {
      if (isEditMode) {
        const result = await updateTask.mutateAsync(values);
        console.log('Update task mutation completed:', result);
      } else {
        const result = await createTask.mutateAsync(values);
        console.log('Create task mutation completed:', result);
      }

      console.log('Task operation successful');
      invalidateQueries();
      toast({
        title: "Success",
        description: `Task ${isEditMode ? 'updated' : 'created'} successfully`,
      });
      form.reset();
      onSuccess?.();
    } catch (error) {
      console.error('Task operation failed:', error);
      toast({
        title: "Error",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  if (loadingDevelopers) {
    return <div>Loading project developers...</div>;
  }

  if (!developers?.length) {
    return <div>No developers assigned to this project. Please add developers to the project first.</div>;
  }

  const isSubmitting = createTask.isPending || updateTask.isPending;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="assigneeId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assignee</FormLabel>
                <Select
                  onValueChange={(value) => field.onChange(Number(value))}
                  value={field.value?.toString()}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a developer" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {developers?.map((developer) => (
                      <SelectItem key={developer.id} value={developer.id.toString()}>
                        {developer.username} ({developer.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priority</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="high">
                      <div className="flex items-center gap-2">
                        <ArrowUpCircle className="h-4 w-4 text-red-500" />
                        High
                      </div>
                    </SelectItem>
                    <SelectItem value="medium">
                      <div className="flex items-center gap-2">
                        <ArrowRightCircle className="h-4 w-4 text-yellow-500" />
                        Medium
                      </div>
                    </SelectItem>
                    <SelectItem value="low">
                      <div className="flex items-center gap-2">
                        <ArrowDownCircle className="h-4 w-4 text-green-500" />
                        Low
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="storyPoints"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Story Points</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="todo">To Do</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="priority"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Priority</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="high">
                    <div className="flex items-center gap-2">
                      <ArrowUpCircle className="h-4 w-4 text-red-500" />
                      High
                    </div>
                  </SelectItem>
                  <SelectItem value="medium">
                    <div className="flex items-center gap-2">
                      <ArrowRightCircle className="h-4 w-4 text-yellow-500" />
                      Medium
                    </div>
                  </SelectItem>
                  <SelectItem value="low">
                    <div className="flex items-center gap-2">
                      <ArrowDownCircle className="h-4 w-4 text-green-500" />
                      Low
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="dueDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Due Date</FormLabel>
              <Popover>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full pl-3 text-left font-normal",
                        !field.value && "text-muted-foreground"
                      )}
                      type="button"
                    >
                      {field.value ? (
                        format(new Date(field.value), "PPP")
                      ) : (
                        <span>Set due date</span>
                      )}
                      <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={field.value ? new Date(field.value) : undefined}
                    onSelect={(date) => field.onChange(date?.toISOString() ?? null)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-4">
          <DialogClose asChild>
            <Button variant="outline" type="button">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {isEditMode ? 'Update' : 'Create'} Task
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default TaskForm;