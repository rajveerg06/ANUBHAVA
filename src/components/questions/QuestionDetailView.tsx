import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthContext';
import { ArrowLeft, Edit2, Send, User, X, Trash2, Brain, Sparkles, Loader2, AlertCircle, Check } from 'lucide-react';
import { format } from 'date-fns';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Separator } from '@/components/ui/separator';

interface ResponseWithProfile {
  id: string;
  question_id: string;
  responder_id: string;
  response_text: string;
  created_at: string;
  updated_at: string;
  responder?: {
    full_name: string;
  };
}

interface QuestionDetailViewProps {
  questionId: string;
  onBack: () => void;
  userRole: 'seeker' | 'swamiji' | 'organization_admin';
}

export function QuestionDetailView({ questionId, onBack, userRole }: QuestionDetailViewProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [editedCategory, setEditedCategory] = useState('');
  const [responseText, setResponseText] = useState('');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [showAiPanel, setShowAiPanel] = useState(false);

  // Fetch question details
  const { data: question, isLoading } = useQuery({
    queryKey: ['question-detail', questionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .eq('id', questionId)
        .single();

      if (error) throw error;

      // Get additional data
      const [orgData, askerData] = await Promise.all([
        data.organization_id ? supabase.from('organizations').select('name').eq('id', data.organization_id).single() : null,
        supabase.from('profiles').select('full_name').eq('user_id', data.user_id).single()
      ]);

      return {
        ...data,
        organization: orgData?.data,
        asker: askerData.data
      };
    },
  });

  // Fetch all responses with real-time updates
  const { data: responses = [], refetch: refetchResponses } = useQuery<ResponseWithProfile[]>({
    queryKey: ['question-responses-detail', questionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('question_responses')
        .select('*')
        .eq('question_id', questionId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Get responder profiles
      if (data && data.length > 0) {
        const responderIds = [...new Set(data.map(r => r.responder_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', responderIds);

        const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
        
        return data.map(response => ({
          ...response,
          responder: profileMap.get(response.responder_id)
        })) as ResponseWithProfile[];
      }

      return data as ResponseWithProfile[] || [];
    },
  });

  // Set up real-time subscription for responses
  useEffect(() => {
    const channel = supabase
      .channel('question-responses-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'question_responses',
          filter: `question_id=eq.${questionId}`,
        },
        () => {
          refetchResponses();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [questionId, refetchResponses]);

  // Initialize edit form
  useEffect(() => {
    if (question) {
      setEditedTitle(question.title);
      setEditedContent(question.content);
      setEditedCategory(question.category || '');
    }
  }, [question]);

  // Load existing AI analysis if available
  useEffect(() => {
    if (question?.ai_analysis) {
      setAiAnalysis(question.ai_analysis);
      setShowAiPanel(true);
    }
  }, [question]);

  // Update question mutation
  const updateQuestionMutation = useMutation({
    mutationFn: async (data: { title: string; content: string; category: string }) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('questions')
        .update({
          title: data.title,
          content: data.content,
          category: data.category,
          updated_at: new Date().toISOString(),
        })
        .eq('id', questionId)
        .eq('user_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      toast({
        title: "Question Updated",
        description: "Your question has been updated successfully",
      });
      setIsEditing(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Add response mutation
  const addResponseMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!user?.id) throw new Error('Not authenticated');

      // Insert response
      const { error: responseError } = await supabase
        .from('question_responses')
        .insert({
          question_id: questionId,
          responder_id: user.id,
          response_text: text,
        });

      if (responseError) throw responseError;

      // Update question status to "answered" if this is a response from swamiji/admin
      if (userRole === 'swamiji' || userRole === 'organization_admin') {
        const { error: statusError } = await supabase
          .from('questions')
          .update({ status: 'answered' })
          .eq('id', questionId);

        if (statusError) throw statusError;
      }
    },
    onSuccess: () => {
      refetchResponses();
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
      toast({
        title: "Response Sent",
        description: "Your response has been added to the conversation",
      });
      setResponseText('');
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete question mutation
  const deleteQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('Not authenticated');

      // Get user profile for notification
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .single();

      const { error } = await supabase
        .from('questions')
        .delete()
        .eq('id', questionId)
        .eq('user_id', user.id);

      if (error) throw error;

      // Send cancellation notifications
      if (question?.organization_id) {
        await supabase.functions.invoke('notify-question-cancelled', {
          body: {
            userId: user.id,
            organizationId: question.organization_id,
            title: question.title,
            userName: userProfile?.full_name || 'A devotee',
          },
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      toast({
        title: "Question Deleted",
        description: "Your question has been deleted and responders have been notified",
      });
      onBack();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Approve question mutation
  const approveQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('questions')
        .update({ status: 'approved' })
        .eq('id', questionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      toast({
        title: "Question Approved",
        description: "The question has been approved and is now visible to the community",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Reject question mutation
  const rejectQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('questions')
        .update({ status: 'rejected' })
        .eq('id', questionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-detail', questionId] });
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      toast({
        title: "Question Rejected",
        description: "The question has been rejected",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // AI Analysis mutation
  const analyzeQuestionMutation = useMutation({
    mutationFn: async () => {
      if (!question) throw new Error('No question to analyze');
      
      const { data, error } = await supabase.functions.invoke('ai-question-analyzer', {
        body: { 
          questionId: question.id,
          questionText: question.content,
          category: question.category
        }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      return data.analysis;
    },
    onSuccess: (analysis) => {
      setAiAnalysis(analysis);
      setShowAiPanel(true);
      toast({
        title: "AI Analysis Complete",
        description: "AI has analyzed the question and provided guidance",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to analyze question",
        variant: "destructive",
      });
    },
  });

  const handleUpdateQuestion = () => {
    if (!editedTitle.trim() || !editedContent.trim()) return;
    updateQuestionMutation.mutate({
      title: editedTitle,
      content: editedContent,
      category: editedCategory,
    });
  };

  const handleAddResponse = () => {
    if (!responseText.trim()) return;
    addResponseMutation.mutate(responseText);
  };

  const handleAnalyze = () => {
    analyzeQuestionMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center py-8">
        <div className="text-lg">Loading question...</div>
      </div>
    );
  }

  if (!question) {
    return <div className="text-center py-8">Question not found</div>;
  }

  const canEdit = userRole === 'seeker' && question.user_id === user?.id;
  const isQuestionOwner = question.user_id === user?.id;
  const canRespond = userRole === 'swamiji' || userRole === 'organization_admin' || (userRole === 'seeker' && isQuestionOwner);
  const canUseAI = userRole === 'swamiji' || userRole === 'organization_admin';
  const canApprove = (userRole === 'swamiji' || userRole === 'organization_admin') && question.status === 'pending';

  return (
    <div className="space-y-6 w-full max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <Button variant="outline" onClick={onBack} size="sm">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Questions
        </Button>
      </div>

      {/* Question Card */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="edit-title">Question Title</Label>
                    <Input
                      id="edit-title"
                      value={editedTitle}
                      onChange={(e) => setEditedTitle(e.target.value)}
                      placeholder="Question title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-category">Category</Label>
                    <Input
                      id="edit-category"
                      value={editedCategory}
                      onChange={(e) => setEditedCategory(e.target.value)}
                      placeholder="e.g., Spirituality, Philosophy"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <CardTitle className="text-xl">{question.title}</CardTitle>
                  <CardDescription className="mt-2">
                    Asked by {question.asker?.full_name} • {question.organization?.name}
                    {question.category && ` • ${question.category}`}
                  </CardDescription>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={question.status === 'pending' ? 'secondary' : 'default'}>
                {question.status}
              </Badge>
              {canApprove && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => rejectQuestionMutation.mutate()}
                    disabled={rejectQuestionMutation.isPending}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => approveQuestionMutation.mutate()}
                    disabled={approveQuestionMutation.isPending}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    Approve
                  </Button>
                </div>
              )}
              {canEdit && !isEditing && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsEditing(true)}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowDeleteDialog(true)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isEditing ? (
            <>
              <div>
                <Label htmlFor="edit-content">Question Details</Label>
                <Textarea
                  id="edit-content"
                  value={editedContent}
                  onChange={(e) => setEditedContent(e.target.value)}
                  placeholder="Question details"
                  rows={6}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={handleUpdateQuestion}
                  disabled={updateQuestionMutation.isPending}
                >
                  {updateQuestionMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false);
                    setEditedTitle(question.title);
                    setEditedContent(question.content);
                    setEditedCategory(question.category || '');
                  }}
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm whitespace-pre-wrap">{question.content}</p>
              <p className="text-xs text-muted-foreground">
                Asked on {format(new Date(question.created_at), 'PPp')}
                {question.updated_at !== question.created_at && 
                  ` • Updated on ${format(new Date(question.updated_at), 'PPp')}`
                }
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Split View: AI Analysis (Left) + Conversation (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-[45fr_55fr] gap-6">
        {/* AI Analysis Panel - Left Side (45%) */}
        {canUseAI && (
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Brain className="h-5 w-5 text-primary" />
                AI Guidance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                variant="outline"
                onClick={handleAnalyze}
                disabled={analyzeQuestionMutation.isPending}
                className="w-full"
              >
                {analyzeQuestionMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {aiAnalysis ? 'Refresh Analysis' : 'Get AI Guidance'}
                  </>
                )}
              </Button>

              {aiAnalysis && (
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <h5 className="font-medium text-sm mb-2">AI Analysis:</h5>
                      <div className="text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground">
                        {aiAnalysis}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Conversation Thread - Right Side (2/3) */}
        <Card className={canUseAI ? "lg:col-span-2" : "lg:col-span-3"}>
          <CardHeader>
            <CardTitle className="text-lg">Conversation ({responses.length})</CardTitle>
            <CardDescription>
              Responses and follow-up messages
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {responses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No responses yet. Be the first to respond!
              </p>
            ) : (
              <div className="space-y-3">
                {responses.map((response) => {
                  const isOwnResponse = response.responder_id === user?.id;
                  return (
                    <div
                      key={response.id}
                      className={`p-4 rounded-lg ${
                        isOwnResponse ? 'bg-primary/5 ml-8' : 'bg-muted mr-8'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <User className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          {response.responder?.full_name}
                          {isOwnResponse && ' (You)'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(response.created_at), 'PPp')}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap">{response.response_text}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add Response Form */}
            {canRespond && (
              <div className="space-y-2 border-t pt-4 mt-4">
                <Label htmlFor="response">Continue conversation</Label>
                <Textarea
                  id="response"
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  placeholder="Type your message..."
                  rows={3}
                />
                <Button
                  onClick={handleAddResponse}
                  disabled={addResponseMutation.isPending || !responseText.trim()}
                  className="w-full sm:w-auto"
                >
                  <Send className="h-4 w-4 mr-2" />
                  {addResponseMutation.isPending ? 'Sending...' : 'Send Message'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Question</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this question? This will notify the swamiji and organization admin that you've cancelled your question. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteQuestionMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}