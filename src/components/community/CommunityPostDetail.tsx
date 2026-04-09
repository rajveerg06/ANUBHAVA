import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import PageHeader from "@/components/layout/PageHeader";

interface CommunityPostDetailProps {
  postId: string;
  onBack: () => void;
}

export default function CommunityPostDetail({ postId, onBack }: CommunityPostDetailProps) {
  const [responseText, setResponseText] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: post, isLoading: postLoading } = useQuery({
    queryKey: ["community-post", postId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_posts")
        .select("*")
        .eq("id", postId)
        .single();

      if (error) throw error;

      // Increment view count
      await supabase
        .from("community_posts")
        .update({ view_count: (data.view_count || 0) + 1 })
        .eq("id", postId);

      // Fetch author profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .eq("user_id", data.user_id)
        .single();

      return {
        ...data,
        author: profile
      };
    },
  });

  const { data: responses, isLoading: responsesLoading } = useQuery({
    queryKey: ["community-responses", postId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("community_responses")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Fetch author profiles
      const userIds = data?.map(r => r.user_id).filter(Boolean) || [];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .in("user_id", userIds);

      return data?.map(response => ({
        ...response,
        author: profiles?.find(p => p.user_id === response.user_id)
      }));
    },
  });

  // Real-time subscription for new responses
  useEffect(() => {
    const channel = supabase
      .channel('community-responses-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_responses',
          filter: `post_id=eq.${postId}`
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["community-responses", postId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId, queryClient]);

  const addResponseMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("community_responses")
        .insert({
          post_id: postId,
          user_id: user.id,
          content: responseText,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["community-responses", postId] });
      setResponseText("");
      toast({
        title: "Response posted",
        description: "Your response has been added to the discussion.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAddResponse = () => {
    if (!responseText.trim()) {
      toast({
        title: "Empty response",
        description: "Please write a response before posting.",
        variant: "destructive",
      });
      return;
    }
    addResponseMutation.mutate();
  };

  if (postLoading) {
    return (
      <div className="w-full flex items-center justify-center py-12">
        <div className="text-lg">Loading post...</div>
      </div>
    );
  }

  if (!post) {
    return <div className="text-center py-12">Post not found</div>;
  }

  return (
    <>
      <PageHeader />
      <div className="max-w-4xl mx-auto py-8 space-y-6">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Forum
        </Button>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            {post.is_pinned && <Badge variant="secondary">Pinned</Badge>}
            {post.category && <Badge variant="outline">{post.category}</Badge>}
          </div>
          <CardTitle className="text-2xl">{post.title}</CardTitle>
          <CardDescription>
            by {post.author?.full_name || "Anonymous"} •{" "}
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap">{post.content}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Responses ({responses?.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {responsesLoading ? (
            <div className="text-center py-4">Loading responses...</div>
          ) : responses && responses.length > 0 ? (
            responses.map((response) => (
              <div key={response.id} className="border-l-2 border-primary/20 pl-4 py-2">
                <div className="flex items-start gap-3 mb-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>
                      {response.author?.full_name?.[0] || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium">
                        {response.author?.full_name || "Anonymous"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(response.created_at), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap">{response.content}</p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-muted-foreground text-center py-4">
              No responses yet. Be the first to respond!
            </p>
          )}

          <div className="space-y-2 pt-4 border-t">
            <label className="text-sm font-medium">Add Your Response</label>
            <Textarea
              placeholder="Share your thoughts..."
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
              rows={4}
            />
            <Button
              onClick={handleAddResponse}
              disabled={addResponseMutation.isPending}
            >
              {addResponseMutation.isPending ? "Posting..." : "Post Response"}
            </Button>
          </div>
        </CardContent>
      </Card>
      </div>
    </>
  );
}