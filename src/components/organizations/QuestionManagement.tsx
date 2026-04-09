import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { MessageSquare, Edit, Trash2, CheckCircle, XCircle, Eye } from 'lucide-react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { QuestionDetailView } from '@/components/questions/QuestionDetailView';

// Question edit type
interface EditableQuestion {
  id: string;
  title?: string;
  content?: string;
  category?: string | null;
  status?: string;
}

export function QuestionManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<EditableQuestion | null>(null);
  const [deletingQuestionId, setDeletingQuestionId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    content: '',
    category: '',
    status: '',
  });

  // Fetch questions for the organization
  const { data: questions = [], isLoading } = useQuery({
    queryKey: ['org-questions-management'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Get user's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      if (!profile?.organization_id) return [];

      // Get questions for this organization
      const { data: questionsData, error } = await supabase
        .from('questions')
        .select(`
          *,
          asker:profiles!questions_user_id_fkey(full_name, email)
        `)
        .eq('organization_id', profile.organization_id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get response counts for each question
      const questionIds = questionsData?.map(q => q.id) || [];
      if (questionIds.length === 0) return [];

      const { data: responseCounts } = await supabase
        .from('question_responses')
        .select('question_id')
        .in('question_id', questionIds);

      const countMap = new Map<string, number>();
      responseCounts?.forEach(r => {
        countMap.set(r.question_id, (countMap.get(r.question_id) || 0) + 1);
      });

      return questionsData.map(q => ({
        ...q,
        responseCount: countMap.get(q.id) || 0,
      }));
    },
  });

  // Update question mutation
  const updateQuestionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const { error } = await supabase
        .from('questions')
        .update(data)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-questions-management'] });
      toast({
        title: "Question Updated",
        description: "The question has been updated successfully",
      });
      setEditingQuestion(null);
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
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('questions')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-questions-management'] });
      toast({
        title: "Question Deleted",
        description: "The question has been removed",
      });
      setDeletingQuestionId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleEdit = (question: any) => {
    setEditingQuestion(question);
    setEditFormData({
      title: question.title,
      content: question.content,
      category: question.category || '',
      status: question.status,
    });
  };

  const handleSaveEdit = () => {
    if (!editingQuestion) return;

    updateQuestionMutation.mutate({
      id: editingQuestion.id,
      data: {
        title: editFormData.title,
        content: editFormData.content,
        category: editFormData.category || null,
        status: editFormData.status,
        updated_at: new Date().toISOString(),
      },
    });
  };

  const handleUpdateStatus = (questionId: string, newStatus: string) => {
    updateQuestionMutation.mutate({
      id: questionId,
      data: {
        status: newStatus,
        updated_at: new Date().toISOString(),
      },
    });
  };

  const handleDelete = (questionId: string) => {
    deleteQuestionMutation.mutate(questionId);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      pending: { variant: 'secondary', label: 'Pending' },
      answered: { variant: 'default', label: 'Answered' },
      closed: { variant: 'outline', label: 'Closed' },
    };
    const config = variants[status] || variants.pending;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (selectedQuestionId) {
    return (
      <QuestionDetailView
        questionId={selectedQuestionId}
        onBack={() => setSelectedQuestionId(null)}
        userRole="organization_admin"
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Question Management</h2>
        <Badge variant="secondary">{questions.length} Total Questions</Badge>
      </div>

      {questions.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No questions found
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {questions.map((question: any) => (
            <Card key={question.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{question.title}</CardTitle>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>By: {question.asker?.full_name}</span>
                      {question.category && (
                        <>
                          <span>•</span>
                          <span>{question.category}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{format(new Date(question.created_at), 'PPp')}</span>
                    </div>
                  </div>
                  {getStatusBadge(question.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {question.content}
                </p>

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MessageSquare className="h-4 w-4" />
                  <span>{question.responseCount} responses</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedQuestionId(question.id)}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    View Details
                  </Button>

                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" onClick={() => handleEdit(question)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Edit Question</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="edit-title">Title</Label>
                          <Input
                            id="edit-title"
                            value={editFormData.title}
                            onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="edit-category">Category</Label>
                          <Input
                            id="edit-category"
                            value={editFormData.category}
                            onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                            placeholder="e.g., Spirituality, Philosophy"
                          />
                        </div>
                        <div>
                          <Label htmlFor="edit-content">Content</Label>
                          <Textarea
                            id="edit-content"
                            value={editFormData.content}
                            onChange={(e) => setEditFormData({ ...editFormData, content: e.target.value })}
                            rows={6}
                          />
                        </div>
                        <div>
                          <Label htmlFor="edit-status">Status</Label>
                          <Select
                            value={editFormData.status}
                            onValueChange={(value) => setEditFormData({ ...editFormData, status: value })}
                          >
                            <SelectTrigger className="bg-background">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-background z-50">
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="answered">Answered</SelectItem>
                              <SelectItem value="closed">Closed</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          onClick={handleSaveEdit}
                          disabled={updateQuestionMutation.isPending}
                        >
                          {updateQuestionMutation.isPending ? 'Saving...' : 'Save Changes'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  {question.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUpdateStatus(question.id, 'answered')}
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Mark Answered
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUpdateStatus(question.id, 'closed')}
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Close
                      </Button>
                    </>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDeletingQuestionId(question.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingQuestionId} onOpenChange={() => setDeletingQuestionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Question</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this question? This will also delete all associated responses. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingQuestionId && handleDelete(deletingQuestionId)}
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
