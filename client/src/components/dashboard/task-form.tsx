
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { CalendarIcon, ArrowUpCircle, ArrowRightCircle, ArrowDownCircle } from "lucide-react";
import { DialogClose } from "@radix-ui/react-dialog";
import { useEffect } from "react";

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  assigneeId: z.coerce.number().min(1, "Assignee is required"),
  storyPoints: z.coerce.number().min(1, "Story points are required"),
  status: z.enum(["todo", "in_progress", "completed"]).optional(),
  dueDate: z.date().nullable().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
});

type FormValues = z.infer<typeof formSchema>;

interface TaskFormProps {
  projectId: number;
  initialData?: Task;
  onClose?: () => void;
  onSuccess?: () => void;
  developers?: User[];
}

export function TaskForm({
  projectId,
  initialData,
  onClose,
  onSuccess,
  developers = [],
}: TaskFormProps) {
  const { toast } = useToast();
  const isEditMode = !!initialData;

  console.log('Initializing form with values:', { projectId, initialData, isEditMode });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: initialData?.title || "",
      description: initialData?.description || "",
      assigneeId: initialData?.assigneeId,
      storyPoints: initialData?.storyPoints || 1,
      status: initialData?.status || "todo",
      dueDate: initialData?.dueDate ? new Date(initialData.dueDate) : null,
      priority: initialData?.priority || "medium",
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

  const onSubmit = async (data: FormValues) => {
    console.log('Form submitting with data:', data);
    try {
      if (isEditMode) {
        await updateTask.mutateAsync(data);
        toast({
          title: "Task updated",
          description: "Task has been updated successfully",
        });
      } else {
        await createTask.mutateAsync(data);
        toast({
          title: "Task created",
          description: "Task has been created successfully",
        });
      }
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    } catch (error) {
      console.error('Form submission error:', error);
      toast({
        title: "Error",
        description: "Failed to save task",
        variant: "destructive",
      });
    }
  };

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
                <Input placeholder="Task title" {...field} />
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
                <Textarea placeholder="Task description" {...field} />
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
                <Select onValueChange={(value) => field.onChange(Number(value))} value={field.value?.toString()}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select assignee" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {developers.map((developer) => (
                      <SelectItem key={developer.id} value={developer.id.toString()}>
                        {developer.username}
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
            name="storyPoints"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Story Points</FormLabel>
                <FormControl>
                  <Input type="number" min={1} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <FormItem className="flex flex-col">
                <FormLabel>Due Date (Optional)</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          "pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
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
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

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

        <DialogFooter className="flex justify-end gap-4 mt-4">
          <DialogClose asChild>
            <Button variant="outline" type="button">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={createTask.isPending || updateTask.isPending}>
            {isEditMode ? "Update Task" : "Create Task"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
