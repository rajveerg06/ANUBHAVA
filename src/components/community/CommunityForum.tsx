import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Eye, Search, Plus, Home, ChevronRight } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useNavigate } from "react-router-dom";
import CreatePostForm from "./CreatePostForm";
import CommunityPostDetail from "./CommunityPostDetail";
import PageHeader from "@/components/layout/PageHeader";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface CommunityForumProps {
  isEmbedded?: boolean;
}

export default function CommunityForum({ isEmbedded = false }: CommunityForumProps) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);

  const { data: posts, isLoading } = useQuery({
    queryKey: ["community-posts", searchQuery, selectedCategory],
    queryFn: async () => {
      let query = supabase
        .from("community_posts")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (searchQuery) {
        query = query.or(`title.ilike.%${searchQuery}%,content.ilike.%${searchQuery}%`);
      }

      if (selectedCategory) {
        query = query.eq("category", selectedCategory);
      }

      const { data: postsData, error } = await query;
      if (error) throw error;

      // Fetch response counts
      const postIds = postsData?.map(p => p.id) || [];
      const { data: responseCounts } = await supabase
        .from("community_responses")
        .select("post_id")
        .in("post_id", postIds);

      const countMap = responseCounts?.reduce((acc, r) => {
        acc[r.post_id] = (acc[r.post_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      // Fetch author profiles
      const userIds = postsData?.map(p => p.user_id).filter(Boolean) || [];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .in("user_id", userIds);

      return postsData?.map(post => ({
        ...post,
        author: profiles?.find(p => p.user_id === post.user_id),
        response_count: countMap[post.id] || 0
      }));
    },
  });

  const categories = ["General", "Spiritual Practice", "Philosophy", "Events", "Q&A"];

  if (selectedPostId) {
    return (
      <CommunityPostDetail
        postId={selectedPostId}
        onBack={() => setSelectedPostId(null)}
      />
    );
  }

  if (showCreateForm) {
    return (
      <CreatePostForm
        onSuccess={() => setShowCreateForm(false)}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

  // Embedded view (compact for hub)
  if (isEmbedded) {
    return (
      <div className="space-y-4">
        {/* Search and Filters */}
        <div className="flex gap-2 flex-col md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search posts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Dialog open={showCreateForm} onOpenChange={setShowCreateForm}>
            <DialogTrigger asChild>
              <Button size="sm" variant="sacred">
                <Plus className="h-4 w-4 mr-2" />
                New Post
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
              <DialogHeader className="bg-gradient-sunrise text-white px-6 py-4 rounded-t-lg shrink-0">
                <DialogTitle className="text-white">Create a New Post</DialogTitle>
              </DialogHeader>
              <div className="overflow-y-auto flex-1 px-6 py-4">
                <CreatePostForm
                  onSuccess={() => setShowCreateForm(false)}
                  onCancel={() => setShowCreateForm(false)}
                />
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Category Filter */}
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={selectedCategory === null ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory(null)}
          >
            All
          </Button>
          {categories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </Button>
          ))}
        </div>

        {/* Posts List - Compact */}
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Loading posts...</div>
        ) : posts && posts.length > 0 ? (
          <div className="space-y-3">
            {posts.map((post) => (
              <Card
                key={post.id}
                className="border shadow-sm hover:shadow-md transition-shadow cursor-pointer"
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Post Title and Badges */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {post.is_pinned && (
                            <Badge variant="secondary" className="shrink-0">Pinned</Badge>
                          )}
                          {post.category && (
                            <Badge variant="outline" className="shrink-0">{post.category}</Badge>
                          )}
                        </div>
                      </div>
                      
                      <h3 className="font-semibold text-foreground line-clamp-1 mb-1">{post.title}</h3>
                      
                      {/* Post Content Preview */}
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{post.content}</p>

                      {/* Author and Stats */}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>by {post.author?.full_name || "Anonymous"}</span>
                        <span>{formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}</span>
                        <div className="flex items-center gap-1">
                          <MessageSquare className="h-3 w-3" />
                          <span>{post.response_count || 0}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          <span>{post.view_count}</span>
                        </div>
                      </div>
                    </div>

                    {/* View Button - Small on Right */}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedPostId(post.id)}
                      className="shrink-0 h-10 w-10 p-0"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="text-center py-8">
              <p className="text-muted-foreground">No posts found. Be the first to start a conversation!</p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // Full page view (for standalone forum page)
  return (
    <>
      <PageHeader />
      <div className="max-w-7xl mx-auto py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-4 mb-2">
              <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
                <Home className="mr-2 h-4 w-4" />
                Dashboard
              </Button>
            </div>
            <h1 className="text-3xl font-bold">Community Forum</h1>
            <p className="text-muted-foreground">Join the conversation with fellow seekers</p>
          </div>
          <Button onClick={() => setShowCreateForm(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Post
          </Button>
        </div>

      <div className="flex gap-4 flex-col md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search posts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={selectedCategory === null ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory(null)}
          >
            All
          </Button>
          {categories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12">Loading posts...</div>
      ) : posts && posts.length > 0 ? (
        <div className="space-y-4">
          {posts.map((post) => (
            <Card
              key={post.id}
              className="hover:shadow-lg transition-shadow cursor-pointer"
              onClick={() => setSelectedPostId(post.id)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {post.is_pinned && (
                        <Badge variant="secondary">Pinned</Badge>
                      )}
                      {post.category && (
                        <Badge variant="outline">{post.category}</Badge>
                      )}
                    </div>
                    <CardTitle className="text-xl mb-2">{post.title}</CardTitle>
                    <CardDescription>
                      by {post.author?.full_name || "Anonymous"} •{" "}
                      {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground line-clamp-2 mb-4">{post.content}</p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <MessageSquare className="h-4 w-4" />
                    <span>{post.response_count || 0} responses</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Eye className="h-4 w-4" />
                    <span>{post.view_count} views</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="text-center py-12">
            <p className="text-muted-foreground">No posts found. Be the first to start a conversation!</p>
          </CardContent>
        </Card>
      )}
      </div>
    </>
  );
}