import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { insertSprintSchema, type Sprint, type InsertSprint } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { DialogClose } from "@radix-ui/react-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface SprintFormProps {
  projectId: number;
  initialData?: Sprint;
  onSuccess?: () => void;
}

export function SprintForm({ projectId, initialData, onSuccess }: SprintFormProps) {
  const { toast } = useToast();
  const isEditMode = !!initialData;
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);

  const form = useForm<InsertSprint>({
    resolver: zodResolver(insertSprintSchema),
    defaultValues: {
      name: initialData?.name ?? "",
      goal: initialData?.goal ?? "",
      capacity: initialData?.capacity ?? 0,
      status: initialData?.status ?? "planned",
      startDate: initialData?.startDate,
      endDate: initialData?.endDate,
      projectId,
    },
  });

  const createSprint = useMutation({
    mutationFn: async (data: InsertSprint) => {
      const res = await apiRequest(
        "POST",
        `/api/projects/${projectId}/sprints`,
        data
      );
      return res.json();
    },
    onSuccess: (sprint: Sprint) => {
      invalidateQueries();
      showSuccessToast("Sprint created successfully");
    },
  });

  const updateSprint = useMutation({
    mutationFn: async (data: InsertSprint) => {
      const res = await apiRequest(
        "PATCH",
        `/api/projects/${projectId}/sprints/${initialData!.id}`,
        data
      );
      return res.json();
    },
    onSuccess: (sprint: Sprint) => {
      invalidateQueries();
      showSuccessToast("Sprint updated successfully");
    },
  });

  const deleteSprint = useMutation({
    mutationFn: async () => {
      const res = await apiRequest(
        "DELETE",
        `/api/projects/${projectId}/sprints/${initialData!.id}`
      );
      return res.json();
    },
    onSuccess: () => {
      invalidateQueries();
      showSuccessToast("Sprint deleted successfully");
    },
  });

  const invalidateQueries = () => {
    queryClient.invalidateQueries({ 
      queryKey: [`/api/projects/${projectId}/sprints`] 
    });
    queryClient.invalidateQueries({
      queryKey: [`/api/projects/${projectId}/sprints/historical`]
    });
  };

  const showSuccessToast = (message: string) => {
    toast({
      title: "Success",
      description: message,
    });

    form.reset();
    onSuccess?.();
    document.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click();
  };

  const onError = (error: Error) => {
    toast({
      title: "Error",
      description: error.message,
      variant: "destructive",
    });
  };

  const onSubmit = async (data: InsertSprint) => {
    if (isEditMode) {
      updateSprint.mutate(data, { onError });
    } else {
      createSprint.mutate(data, { onError });
    }
  };

  const handleDelete = () => {
    deleteSprint.mutate(undefined, { onError });
  };

  const isSubmitting = createSprint.isPending || updateSprint.isPending || deleteSprint.isPending;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sprint Name</FormLabel>
              <FormControl>
                <Input placeholder="Sprint 1" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start Date</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(new Date(field.value), "PPP")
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
                      selected={field.value ? new Date(field.value) : undefined}
                      onSelect={(date) => field.onChange(date?.toISOString())}
                      disabled={(date) => 
                        !isEditMode && date < new Date()
                      }
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>End Date</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(new Date(field.value), "PPP")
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
                      selected={field.value ? new Date(field.value) : undefined}
                      onSelect={(date) => field.onChange(date?.toISOString())}
                      disabled={(date) => 
                        !isEditMode && date < new Date() || 
                        (form.getValues("startDate") && date < new Date(form.getValues("startDate")))
                      }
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
          name="goal"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sprint Goal</FormLabel>
              <FormControl>
                <Input placeholder="Complete core user management features" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="capacity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Team Capacity (Story Points)</FormLabel>
                <FormControl>
                  <Input 
                    type="number" 
                    min={0}
                    placeholder="40"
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
                <Select 
                  value={field.value} 
                  onValueChange={field.onChange}
                  disabled={!isEditMode}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="planned">Planned</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex justify-end gap-4">
          <DialogClose asChild>
            <Button variant="outline" type="button">
              Cancel
            </Button>
          </DialogClose>
          {isEditMode && (
            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
              <AlertDialogTrigger asChild>
                <Button 
                  variant="destructive" 
                  type="button"
                  disabled={isSubmitting}
                >
                  {isSubmitting && deleteSprint.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Sprint</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete this sprint? This action cannot be undone.
                    All tasks in this sprint will be moved to the backlog.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={handleDelete}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Delete Sprint
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && (createSprint.isPending || updateSprint.isPending) && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {isEditMode ? 'Update' : 'Create'} Sprint
          </Button>
        </div>
      </form>
    </Form>
  );
}