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
import { MultiSelect } from "@/components/ui/multi-select";
import { useToast } from "@/hooks/use-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { insertProjectSchema, type Project, type User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { DialogClose } from "@radix-ui/react-dialog";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";

type FormValues = z.infer<typeof insertProjectSchema> & { developerIds: number[] };

interface ProjectFormProps {
  onSuccess?: () => void;
}

export default function ProjectForm({ onSuccess }: ProjectFormProps) {
  const { toast } = useToast();
  const { user } = useAuth();

  const form = useForm<FormValues>({
    resolver: zodResolver(insertProjectSchema.extend({
      developerIds: z.array(z.number()).default([])
    })),
    defaultValues: {
      name: "",
      description: "",
      ownerId: user?.id,
      developerIds: [],
    },
  });

  // Get all developers to populate the developers dropdown
  const { data: developers } = useQuery<User[]>({
    queryKey: ["/api/developers"],
  });

  const createProject = useMutation({
    mutationFn: async (data: FormValues) => {
      const res = await apiRequest("POST", "/api/projects", {
        ...data,
        ownerId: user?.id,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Success",
        description: "Project created successfully",
      });
      form.reset();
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
        onSubmit={form.handleSubmit((data) => createProject.mutate(data))}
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
          <Button 
            type="submit" 
            disabled={createProject.isPending || !user?.id}
          >
            {createProject.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Create Project
          </Button>
        </div>
      </form>
    </Form>
  );
}