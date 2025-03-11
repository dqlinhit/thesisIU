import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { format } from "date-fns";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Comment, User } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, User as UserIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";

const commentSchema = z.object({
  content: z.string().min(1, "Comment cannot be empty"),
});

type FormValues = z.infer<typeof commentSchema>;

interface CommentSectionProps {
  taskId: number;
}

export function CommentSection({ taskId }: CommentSectionProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [mentionSearch, setMentionSearch] = useState("");
  const [showMentions, setShowMentions] = useState(false);
  const [cursorPosition, setCursorPosition] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Set up WebSocket connection
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("Connected to WebSocket server");
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'comment' && message.data.taskId === taskId) {
          console.log('Received comment update:', message.data);
          // Invalidate comments query to refresh the list
          queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/comments`] });
        }
      } catch (error) {
        console.error("Error processing WebSocket message:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    setSocket(ws);

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [taskId]);

  // Get developers for mentions
  const { data: developers = [] } = useQuery<User[]>({
    queryKey: ["/api/developers"],
  });

  // Get comments and their authors
  const { data: comments = [], isLoading } = useQuery<(Comment & { author?: User })[]>({
    queryKey: [`/api/tasks/${taskId}/comments`],
    onError: (error) => {
      console.error('Error fetching comments:', error);
      toast({
        title: "Error",
        description: "Failed to load comments",
        variant: "destructive",
      });
    }
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(commentSchema),
    defaultValues: {
      content: "",
    },
  });

  const createComment = useMutation({
    mutationFn: async (data: FormValues) => {
      console.log('Creating comment with data:', data);
      try {
        const res = await apiRequest(
          "POST",
          `/api/tasks/${taskId}/comments`,
          data
        );
        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Failed to create comment");
        }
        const result = await res.json();
        console.log('Create comment API response:', result);
        return result;
      } catch (error) {
        console.error('Create comment API error:', error);
        throw error;
      }
    },
    onSuccess: () => {
      form.reset();
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}/comments`] });
      toast({
        title: "Success",
        description: "Comment posted successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to post comment",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: FormValues) => {
    createComment.mutate(values);
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const position = e.target.selectionStart;
    setCursorPosition(position);

    // Check if we're in the middle of typing a mention
    const textBeforeCursor = value.slice(0, position);
    const matches = textBeforeCursor.match(/@(\w*)$/);

    if (matches) {
      setMentionSearch(matches[1]);
      setShowMentions(true);
    } else {
      setShowMentions(false);
    }

    form.setValue("content", value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentions && (e.key === 'Tab' || e.key === 'Enter')) {
      e.preventDefault();
      // Get the first matching developer
      const matchingDev = developers.find(dev => 
        dev.username.toLowerCase().includes(mentionSearch.toLowerCase()) &&
        dev.id !== user?.id
      );
      if (matchingDev) {
        insertMention(matchingDev.username);
      }
    }
  };

  const insertMention = (username: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const content = form.getValues("content");
    const beforeMention = content.slice(0, cursorPosition).replace(/@\w*$/, '');
    const afterMention = content.slice(cursorPosition);

    const newContent = `${beforeMention}@${username} ${afterMention}`;
    form.setValue("content", newContent);
    setShowMentions(false);

    // Set focus back to textarea and move cursor to end of mention
    textarea.focus();
    const newCursorPosition = beforeMention.length + username.length + 2; // +2 for @ and space
    textarea.setSelectionRange(newCursorPosition, newCursorPosition);
    setCursorPosition(newCursorPosition);
  };

  const highlightMentions = (text: string) => {
    return text.split(/(@\w+)/).map((part, index) => {
      if (part.startsWith('@')) {
        return <span key={index} className="text-primary font-medium">{part}</span>;
      }
      return part;
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        {comments.map((comment) => (
          <div key={comment.id} className="flex gap-3">
            <Avatar className="h-8 w-8">
              <AvatarFallback>
                {comment.author?.username?.[0]?.toUpperCase() || <UserIcon className="h-4 w-4" />}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{comment.author?.username || "Unknown User"}</span>
                <span className="text-sm text-muted-foreground">
                  {format(new Date(comment.createdAt), "MMM d, yyyy 'at' h:mm a")}
                </span>
              </div>
              <p className="mt-1 text-sm">{highlightMentions(comment.content)}</p>
            </div>
          </div>
        ))}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem className="relative">
                <FormControl>
                  <Textarea
                    placeholder="Write a comment... (Use @ to mention team members)"
                    className="min-h-[80px]"
                    ref={textareaRef}
                    {...field}
                    onChange={handleTextareaChange}
                    onKeyDown={handleKeyDown}
                  />
                </FormControl>
                {showMentions && (
                  <div className="absolute bottom-full mb-1 w-full">
                    <Command className="rounded-lg border shadow-md">
                      <CommandInput 
                        placeholder="Search team members..."
                        value={mentionSearch}
                        onValueChange={setMentionSearch}
                      />
                      <CommandEmpty>No team members found.</CommandEmpty>
                      <CommandGroup>
                        {developers
                          .filter(dev => 
                            dev.username.toLowerCase().includes(mentionSearch.toLowerCase()) &&
                            dev.id !== user?.id
                          )
                          .map(dev => (
                            <CommandItem
                              key={dev.id}
                              value={dev.username}
                              onSelect={() => {
                                insertMention(dev.username);
                              }}
                              className="cursor-pointer"
                            >
                              <Avatar className="h-6 w-6 mr-2">
                                <AvatarFallback>
                                  {dev.username[0].toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              {dev.username}
                            </CommandItem>
                          ))
                        }
                      </CommandGroup>
                    </Command>
                  </div>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            className="w-full"
            disabled={createComment.isPending}
          >
            {createComment.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Post Comment
          </Button>
        </form>
      </Form>
    </div>
  );
}