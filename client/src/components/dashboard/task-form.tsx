import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { DialogFooter } from "@/components/ui/dialog";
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
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Task, User } from "@shared/schema";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, ArrowUpCircle, ArrowRightCircle, ArrowDownCircle } from "lucide-react";
import { DialogClose } from "@radix-ui/react-dialog";
import { format } from "date-fns";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { CalendarIcon } from "lucide-react";

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  assigneeId: z.number().min(1, "Assignee is required"),
  storyPoints: z.number().min(1, "Story points are required"),
  status: z.enum(["todo", "in_progress", "completed"]).default("todo"),
  dueDate: z.date().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  projectId: z.number(),
  sprintId: z.number().nullable().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface TaskFormProps {
  projectId: number;
  initialData?: Task;
  onSuccess?: () => void;
  onClose?: () => void;
  developers?: User[];
}

export function TaskForm({
  projectId,
  initialData,
  onSuccess,
  onClose,
  developers = [],
}: TaskFormProps) {
  const { toast } = useToast();
  const isEditMode = !!initialData;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: initialData?.title ?? "",
      description: initialData?.description ?? "",
      status: initialData?.status ?? "todo",
      projectId: projectId,
      assigneeId: initialData?.assigneeId ?? undefined,
      storyPoints: initialData?.storyPoints ?? 1,
      dueDate: initialData?.dueDate ? new Date(initialData.dueDate) : null,
      priority: initialData?.priority ?? "medium",
      sprintId: initialData?.sprintId ?? null,
    },
  });

  const createTask = useMutation({
    mutationFn: async (data: FormValues) => {
      console.log('Creating task with data:', data);
      try {
        const requestData = {
          ...data,
          dueDate: data.dueDate ? data.dueDate.toISOString() : null,
        };

        const res = await apiRequest(
          "POST",
          `/api/projects/${projectId}/tasks`,
          requestData
        );

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || 'Failed to create task');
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
          throw new Error(error.error || 'Failed to update task');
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

  const onSubmit = async (values: FormValues) => {
    console.log('Form submitted with values:', values);
    try {
      if (isEditMode) {
        const result = await updateTask.mutateAsync(values);
        console.log('Update task mutation completed:', result);
      } else {
        const result = await createTask.mutateAsync(values);
        console.log('Create task mutation completed:', result);
      }

      invalidateQueries();
      toast({
        title: "Success",
        description: `Task ${isEditMode ? 'updated' : 'created'} successfully`,
      });

      form.reset();
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    } catch (error) {
      console.error('Task operation failed:', error);
      toast({
        title: "Error",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  if (!developers.length) {
    return <div>No developers available. Please add developers to the project first.</div>;
  }

  const isSubmitting = createTask.isPending || updateTask.isPending;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="Enter task title" {...field} />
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
                <Textarea
                  placeholder="Enter task description"
                  className="min-h-[100px]"
                  {...field}
                />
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
                      <SelectValue placeholder="Select assignee" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {developers.map((developer) => (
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
                    min={1}
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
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
                      <SelectValue placeholder="Select status" />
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
          name="dueDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Due Date (Optional)</FormLabel>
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
                        format(field.value, "PPP")
                      ) : (
                        <span>Pick a date</span>
                      )}
                      <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={field.value || undefined}
                    onSelect={field.onChange}
                    disabled={(date) =>
                      date < new Date(new Date().setHours(0, 0, 0, 0))
                    }
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        <DialogFooter className="flex justify-end gap-4">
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
        </DialogFooter>
      </form>
    </Form>
  );
}