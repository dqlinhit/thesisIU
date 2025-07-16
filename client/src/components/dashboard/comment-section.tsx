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
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0); // Added state for selected mention
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mentionListRef = useRef<HTMLDivElement>(null); // Added ref for mention list

  // Set up WebSocket connection
  useEffect(() => {
    if (!user?.id) return;
    
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log("Connected to WebSocket server");
      // Send authentication message to associate socket with user
      ws.send(JSON.stringify({
        type: 'auth',
        data: { userId: user.id }
      }));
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

  const onSubmit = async (values: FormValues) => {
    try {
      // Highlight mention formatting for better user experience
      const formattedContent = values.content.replace(/@(\w+)/g, (match) => {
        // Check if the username exists in developers list
        const username = match.substring(1);
        const developer = developers.find(dev => dev.username === username);
        return developer ? match : match; // We'll keep the original text either way
      });

      const commentData = {
        ...values,
        content: formattedContent
      };

      console.log('Creating comment with data:', commentData);
      const response = await fetch(`/api/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(commentData)
      });

      if (!response.ok) throw new Error('Failed to create comment');

      const comment = await response.json();
      console.log('Create comment API response:', comment);

      form.reset();
      setShowMentions(false);
    } catch (error) {
      console.error('Error creating comment:', error);
      toast({
        title: "Error",
        description: "Failed to create comment",
        variant: "destructive",
      });
    }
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
      setSelectedMentionIndex(0); // Reset selected index
    } else {
      setShowMentions(false);
    }

    form.setValue("content", value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentions) {
      const filteredDevelopers = developers.filter(dev =>
        dev.username.toLowerCase().includes(mentionSearch.toLowerCase())
      );

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedMentionIndex(prev =>
          prev < filteredDevelopers.length - 1 ? prev + 1 : prev
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedMentionIndex(prev => prev > 0 ? prev - 1 : 0);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (filteredDevelopers.length > 0) {
          completeMention(filteredDevelopers[selectedMentionIndex].username);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setShowMentions(false);
      }
    }
  };

  const completeMention = (username: string) => {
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

  // Close mentions dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (mentionListRef.current && !mentionListRef.current.contains(event.target as Node) &&
          textareaRef.current && !textareaRef.current.contains(event.target as Node)) {
        setShowMentions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Format comment text to highlight mentions for display
  const formatCommentContent = (content: string) => {
    return content.replace(/@(\w+)/g, (match, username) => {
      const isDeveloper = developers.some(dev => dev.username === username);
      return isDeveloper
        ? `<span class="text-blue-500 font-medium">${match}</span>`
        : match;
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
          <div key={comment.id} className="flex gap-2 p-4 border rounded-lg">
            <Avatar className="h-8 w-8">
              <AvatarFallback>
                {comment.author?.username?.[0]?.toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium">{comment.author?.username || "Unknown"}</span>
                <span className="text-xs text-muted-foreground">
                  {comment.createdAt ? new Date(comment.createdAt).toLocaleString() : ""}
                </span>
              </div>
              <p
                className="text-sm whitespace-pre-line"
                dangerouslySetInnerHTML={{ __html: formatCommentContent(comment.content) }}
              ></p>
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
                  <div
                    ref={mentionListRef}
                    className="absolute bottom-full mb-2 bg-white dark:bg-gray-800 rounded-md shadow-lg border z-10"
                  >
                    <div className="p-2 max-h-40 overflow-y-auto">
                      {developers
                        .filter(dev => dev.username.toLowerCase().includes(mentionSearch.toLowerCase()))
                        .map((dev, index) => (
                          <div
                            key={dev.id}
                            className={`p-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer rounded-md ${
                              index === selectedMentionIndex ? 'bg-gray-100 dark:bg-gray-700' : ''
                            }`}
                            onClick={() => completeMention(dev.username)}
                            onMouseEnter={() => setSelectedMentionIndex(index)}
                          >
                            <div className="flex items-center gap-2">
                              <Avatar className="h-6 w-6">
                                <AvatarFallback className="text-xs">{dev.username.charAt(0).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <span>@{dev.username}</span>
                            </div>
                          </div>
                        ))}
                      {developers.filter(dev => dev.username.toLowerCase().includes(mentionSearch.toLowerCase())).length === 0 && (
                        <div className="p-2 text-sm text-gray-500">No developers found</div>
                      )}
                    </div>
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