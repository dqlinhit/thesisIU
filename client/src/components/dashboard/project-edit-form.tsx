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
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { updateProjectSchema, type Project, type User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { DialogClose } from "@radix-ui/react-dialog";
import { z } from "zod";
import { MultiSelect } from "@/components/ui/multi-select";

type FormValues = z.infer<typeof updateProjectSchema>;

interface ProjectEditFormProps {
  project: Project;
  onSuccess?: () => void;
}

export default function ProjectEditForm({ project, onSuccess }: ProjectEditFormProps) {
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(updateProjectSchema),
    defaultValues: {
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      developerIds: [],
    },
  });

  // Get all developers to populate the developers dropdown
  const { data: developers } = useQuery<User[]>({
    queryKey: ["/api/developers"],
  });

  // Get current project developers
  useQuery<User[]>({
    queryKey: [`/api/projects/${project.id}/developers`],
    onSuccess: (data) => {
      // Set the developerIds field with the current developers' IDs
      form.setValue(
        "developerIds",
        data.map((dev) => dev.id)
      );
    },
  });

  const updateProject = useMutation({
    mutationFn: async (data: FormValues) => {
      const res = await apiRequest("PATCH", `/api/projects/${project.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ 
        queryKey: [`/api/projects/${project.id}`] 
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/projects/${project.id}/developers`]
      });
      toast({
        title: "Success",
        description: "Project updated successfully",
      });
      onSuccess?.();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateProject.mutate(data))}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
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

        <FormField
          control={form.control}
          name="developerIds"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Assign Developers</FormLabel>
              <FormControl>
                <MultiSelect
                  options={
                    developers?.map((dev) => ({
                      label: `${dev.username} (${dev.role})`,
                      value: dev.id.toString(),
                    })) ?? []
                  }
                  selected={field.value.map(String)}
                  onChange={(values) => {
                    field.onChange(values.map(Number));
                  }}
                  placeholder="Select developers..."
                />
              </FormControl>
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
          <Button type="submit" disabled={updateProject.isPending}>
            {updateProject.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Update Project
          </Button>
        </div>
      </form>
    </Form>
  );
}