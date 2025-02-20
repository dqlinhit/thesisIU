import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { insertUserStorySchema, type Project } from "@shared/schema";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

export default function UserStoryForm({
  project,
  onSuccess,
}: {
  project: Project;
  onSuccess?: () => void;
}) {
  const { toast } = useToast();
  const form = useForm({
    resolver: zodResolver(insertUserStorySchema),
    defaultValues: {
      title: "",
      description: "",
      priority: 1,
      storyPoints: 0,
      status: "new" as const,
      projectId: project.id,
      acceptanceCriteria: [],
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: {
      title: string;
      description: string;
      priority: number;
      storyPoints: number;
      status: "new" | "refined" | "ready" | "in_progress" | "done";
      projectId: number;
      acceptanceCriteria?: string[];
    }) => {
      console.log("Submitting data:", data); // Debug log
      const res = await apiRequest(
        "POST",
        `/api/projects/${project.id}/user-stories`,
        data
      );
      if (!res.ok) {
        const errorData = await res.json().catch(() => {
          // If we can't parse JSON, get the text content
          return res.text().then(text => {
            console.error("Raw response:", text); // Debug log
            return {};
          });
        });
        console.error("API Error:", errorData); // Debug log
        throw new Error(errorData.message || "Failed to create user story");
      }
      const responseData = await res.json();
      return responseData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${project.id}/user-stories`],
      });
      toast({
        title: "Success",
        description: "User story created successfully",
      });
      form.reset();
      onSuccess?.();
    },
    onError: (error: Error) => {
      console.error("Mutation error:", error); // Debug log
      toast({
        title: "Error",
        description: error.message || "Failed to create user story. Please try again.",
        variant: "destructive",
      });
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => {
          console.log("Form data:", data); // Debug log
          createMutation.mutate(data);
        })}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="Enter user story title" {...field} />
              </FormControl>
              <FormDescription>
                A clear, concise title for the user story
              </FormDescription>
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
                  placeholder="As a [user type], I want to [action] so that [benefit]"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Follow the user story format to clearly describe the requirement
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Priority</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                  />
                </FormControl>
                <FormDescription>
                  1 (Highest) to 5 (Lowest)
                </FormDescription>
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
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                  />
                </FormControl>
                <FormDescription>
                  Estimate of effort required
                </FormDescription>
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
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="refined">Refined</SelectItem>
                  <SelectItem value="ready">Ready</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="done">Done</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>Current status of the user story</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="acceptanceCriteria"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Acceptance Criteria</FormLabel>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Add acceptance criterion"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const input = e.currentTarget;
                        if (input.value.trim()) {
                          field.onChange([...field.value, input.value.trim()]);
                          input.value = "";
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      const input = e.currentTarget
                        .previousElementSibling as HTMLInputElement;
                      if (input.value.trim()) {
                        field.onChange([...field.value, input.value.trim()]);
                        input.value = "";
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <ScrollArea className="h-24 rounded-md border">
                  <div className="p-2 space-y-2">
                    {field.value.map((criterion, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between gap-2"
                      >
                        <Badge variant="secondary" className="text-xs">
                          {criterion}
                        </Badge>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            field.onChange(
                              field.value.filter((_, i) => i !== index)
                            )
                          }
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
              <FormDescription>
                Press Enter or click the plus button to add a criterion
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          className="w-full"
          disabled={createMutation.isPending}
        >
          {createMutation.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          Create User Story
        </Button>
      </form>
    </Form>
  );
}