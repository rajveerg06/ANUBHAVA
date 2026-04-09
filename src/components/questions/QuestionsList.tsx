import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthContext';
import { MessageCircle, Send, User, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { QuestionDetailView } from './QuestionDetailView';

interface QuestionsListProps {
  userRole: 'seeker' | 'swamiji' | 'organization_admin';
}

export function QuestionsList({ userRole }: QuestionsListProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null);
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');

  const { data: questions = [], isLoading } = useQuery({
    queryKey: ['questions', userRole, user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      let query = supabase
        .from('questions')
        .select(`
          *,
          organization:organizations(name)
        `)
        .order('created_at', { ascending: false });

      if (userRole === 'seeker') {
        query = query.eq('user_id', user.id);
      } else if (userRole === 'swamiji') {
        query = query.eq('swamiji_id', user.id);
      }
      // For organization_admin and facilitator, RLS policies will handle filtering

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  const { data: responses = {} } = useQuery({
    queryKey: ['question-responses', questions.map(q => q.id)],
    queryFn: async () => {
      if (questions.length === 0) return {};

      const { data, error } = await supabase
        .from('question_responses')
        .select('*')
        .in('question_id', questions.map(q => q.id));

      if (error) throw error;

      // Get responder profiles
      if (data && data.length > 0) {
        const responderIds = [...new Set(data.map(r => r.responder_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', responderIds);

        const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
        
        // Add responder info to responses
        const responsesWithProfiles = data.map(response => ({
          ...response,
          responder: profileMap.get(response.responder_id)
        }));

        // Group by question_id
        const grouped: Record<string, any[]> = {};
        responsesWithProfiles.forEach(response => {
          if (!grouped[response.question_id]) {
            grouped[response.question_id] = [];
          }
          grouped[response.question_id].push(response);
        });

        return grouped;
      }

      return {};
    },
    enabled: questions.length > 0,
  });

  const respondMutation = useMutation({
    mutationFn: async ({ questionId, text }: { questionId: string; text: string }) => {
      if (!user?.id) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('question_responses')
        .insert({
          question_id: questionId,
          responder_id: user.id,
          response_text: text,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-responses'] });
      toast({
        title: "Response Submitted",
        description: "Your response has been sent",
      });
      setResponseText('');
      setExpandedQuestion(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleRespond = (questionId: string) => {
    if (!responseText.trim()) return;
    respondMutation.mutate({ questionId, text: responseText });
  };

  // If a question is selected, show the detail view
  if (selectedQuestion) {
    return (
      <QuestionDetailView
        questionId={selectedQuestion}
        onBack={() => setSelectedQuestion(null)}
        userRole={userRole}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center py-8">
        <div className="text-lg">Loading questions...</div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {userRole === 'seeker' ? 'You haven\'t asked any questions yet' : 'No questions to review'}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {questions.map((question) => (
        <Card key={question.id} className="border shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                {/* Question Title and Status */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="font-semibold text-foreground line-clamp-1">{question.title}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {question.organization?.name}
                    </p>
                  </div>
                  <Badge variant={question.status === 'pending' ? 'secondary' : 'default'} className="shrink-0">
                    {question.status}
                  </Badge>
                </div>

                {/* Question Content Preview */}
                <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                  {question.content}
                </p>

                {/* Response Preview - Compact */}
                {responses[question.id] && responses[question.id].length > 0 && (
                  <div className="bg-muted/50 p-2 rounded text-xs mb-3 border border-muted">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-muted-foreground">
                        {responses[question.id].length} {responses[question.id].length === 1 ? 'Response' : 'Responses'}
                      </span>
                    </div>
                    <p className="text-muted-foreground line-clamp-1">
                      {responses[question.id][responses[question.id].length - 1].response_text}
                    </p>
                  </div>
                )}

                {/* Metadata */}
                <p className="text-xs text-muted-foreground">
                  Asked on {format(new Date(question.created_at), 'PPp')}
                  {question.updated_at !== question.created_at && 
                    ` • Updated on ${format(new Date(question.updated_at), 'PPp')}`
                  }
                </p>
              </div>

              {/* View Details Button - Small on Right */}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedQuestion(question.id)}
                className="shrink-0 h-10 w-10 p-0"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
