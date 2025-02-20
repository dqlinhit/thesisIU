import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { type Project, type UserStory } from "@shared/schema";
import { Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import UserStoryForm from "./user-story-form";

export default function BacklogBoard({ project }: { project: Project }) {
  const { user } = useAuth();
  const { data: userStories, isLoading } = useQuery<UserStory[]>({
    queryKey: [`/api/projects/${project.id}/user-stories`],
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const getStatusColor = (status: UserStory["status"]) => {
    const colors = {
      new: "bg-gray-500",
      refined: "bg-blue-500",
      ready: "bg-green-500",
      in_progress: "bg-yellow-500",
      done: "bg-purple-500",
    };
    return colors[status] || "bg-gray-500";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Product Backlog</h2>
          <p className="text-sm text-muted-foreground">
            Manage and prioritize user stories
          </p>
        </div>
        {user?.role === "manager" && (
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                New User Story
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create User Story</DialogTitle>
              </DialogHeader>
              <UserStoryForm project={project} />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-1">
        {userStories?.map((story) => (
          <Card key={story.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{story.title}</CardTitle>
                <Badge className={getStatusColor(story.status)}>
                  {story.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  {story.description}
                </p>
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">Priority:</span>
                  <span>{story.priority}</span>
                  {story.storyPoints && (
                    <>
                      <span className="font-medium ml-4">Story Points:</span>
                      <span>{story.storyPoints}</span>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}