import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { MessageSquare, Clock, User, ArrowUp, CheckCircle, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface Question {
  id: string;
  title: string;
  content: string;
  category: string;
  status: string;
  created_at: string;
  is_anonymous: boolean;
  ai_analysis?: string;
  priority_score?: number;
}

interface LiveQuestionDisplayProps {
  sessionId: string;
  userRole: 'swami' | 'devotee';
  onQuestionAnswered?: (questionId: string) => void;
}

const LiveQuestionDisplay: React.FC<LiveQuestionDisplayProps> = ({
  sessionId,
  userRole,
  onQuestionAnswered
}) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchLiveQuestions();
    
    // Set up real-time subscription for new questions
    const subscription = supabase
      .channel('live-questions')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'questions'
        },
        (payload) => {
          const newQuestion = payload.new as Question;
          setQuestions(prev => [newQuestion, ...prev]);
          
          if (userRole === 'swami') {
            toast({
              title: "New Question Received",
              description: `${newQuestion.title}`,
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'questions'
        },
        (payload) => {
          const updatedQuestion = payload.new as Question;
          setQuestions(prev => prev.map(q => 
            q.id === updatedQuestion.id ? updatedQuestion : q
          ));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [sessionId, userRole]);

  const fetchLiveQuestions = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('questions')
        .select('*')
        .in('status', ['pending', 'live'])
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      setQuestions(data || []);
    } catch (error) {
      console.error('Error fetching live questions:', error);
      toast({
        title: "Error",
        description: "Failed to load questions",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const markAsAnswered = async (questionId: string) => {
    try {
      const { error } = await supabase
        .from('questions')
        .update({ 
          status: 'answered',
          answered_at: new Date().toISOString()
        })
        .eq('id', questionId);

      if (error) throw error;

      setQuestions(prev => prev.filter(q => q.id !== questionId));
      setSelectedQuestion(null);
      onQuestionAnswered?.(questionId);
      
      toast({
        title: "Question Answered",
        description: "Question has been marked as answered",
      });
    } catch (error) {
      console.error('Error marking question as answered:', error);
      toast({
        title: "Error",
        description: "Failed to update question status",
        variant: "destructive",
      });
    }
  };

  const prioritizeQuestion = async (questionId: string) => {
    try {
      const { error } = await supabase
        .from('questions')
        .update({ 
          status: 'live',
          priority_score: 100
        })
        .eq('id', questionId);

      if (error) throw error;

      setQuestions(prev => prev.map(q => 
        q.id === questionId 
          ? { ...q, status: 'live', priority_score: 100 }
          : q
      ));
      
      toast({
        title: "Question Prioritized",
        description: "Question moved to priority queue",
      });
    } catch (error) {
      console.error('Error prioritizing question:', error);
      toast({
        title: "Error",
        description: "Failed to prioritize question",
        variant: "destructive",
      });
    }
  };

  const getQuestionPriority = (question: Question) => {
    if (question.status === 'live' || question.priority_score && question.priority_score > 50) {
      return { label: 'High Priority', variant: 'destructive' as const };
    }
    if (question.ai_analysis) {
      return { label: 'AI Analyzed', variant: 'default' as const };
    }
    return { label: 'Pending', variant: 'secondary' as const };
  };

  const timeAgo = (dateString: string) => {
    const minutes = Math.floor((Date.now() - new Date(dateString).getTime()) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-8">
          <div className="text-center space-y-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="text-sm text-muted-foreground">Loading live questions...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Questions Header */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            Live Questions ({questions.length})
            <Badge variant="outline" className="gap-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              Live
            </Badge>
          </CardTitle>
        </CardHeader>
      </Card>

      {/* Questions List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Questions Panel */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <h3 className="font-medium">Incoming Questions</h3>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[60vh] overflow-y-auto">
            {questions.length === 0 ? (
              <div className="text-center py-8">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h4 className="text-lg font-semibold mb-2">No Active Questions</h4>
                <p className="text-muted-foreground text-sm">
                  Devotees can submit questions during the live session
                </p>
              </div>
            ) : (
              questions.map((question) => {
                const priority = getQuestionPriority(question);
                return (
                  <div 
                    key={question.id} 
                    className={`p-3 border rounded-lg cursor-pointer transition-colors hover:bg-muted/50 ${
                      selectedQuestion?.id === question.id ? 'bg-primary/10 border-primary' : ''
                    }`}
                    onClick={() => setSelectedQuestion(question)}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between">
                        <h5 className="font-medium text-sm line-clamp-1">{question.title}</h5>
                        <Badge variant={priority.variant} className="text-xs">
                          {priority.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {question.content}
                      </p>
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <User className="h-3 w-3" />
                          {question.is_anonymous ? 'Anonymous' : 'Devotee'}
                          <Clock className="h-3 w-3" />
                          {timeAgo(question.created_at)}
                        </div>
                        <span className="text-muted-foreground">{question.category}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Selected Question Details */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <h3 className="font-medium">Question Details</h3>
          </CardHeader>
          <CardContent>
            {selectedQuestion ? (
              <div className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <h4 className="font-medium">{selectedQuestion.title}</h4>
                    <Badge variant={getQuestionPriority(selectedQuestion).variant}>
                      {getQuestionPriority(selectedQuestion).label}
                    </Badge>
                  </div>
                  
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-sm leading-relaxed">{selectedQuestion.content}</p>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>Category: {selectedQuestion.category}</span>
                    <span>Submitted: {timeAgo(selectedQuestion.created_at)}</span>
                    <span>{selectedQuestion.is_anonymous ? 'Anonymous' : 'Named'} Question</span>
                  </div>
                </div>

                {selectedQuestion.ai_analysis && (
                  <>
                    <Separator />
                    <div className="space-y-2">
                      <h5 className="font-medium flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 text-primary" />
                        AI Analysis
                      </h5>
                      <div className="p-3 bg-primary/5 rounded-lg border border-primary/20">
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">
                          {selectedQuestion.ai_analysis}
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {userRole === 'swami' && (
                  <>
                    <Separator />
                    <div className="flex gap-2">
                      {selectedQuestion.status === 'pending' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => prioritizeQuestion(selectedQuestion.id)}
                          className="gap-2"
                        >
                          <ArrowUp className="h-3 w-3" />
                          Prioritize
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => markAsAnswered(selectedQuestion.id)}
                        className="gap-2"
                      >
                        <CheckCircle className="h-3 w-3" />
                        Mark as Answered
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <MessageSquare className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  Select a question to view details
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default LiveQuestionDisplay;