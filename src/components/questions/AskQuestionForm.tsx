import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthContext';
import { MessageCircle, User, ChevronsUpDown, Check, AlertCircle } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';
import { cn } from '@/lib/utils';

export function AskQuestionForm({ onSuccess, isModal }: { onSuccess?: () => void; isModal?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [popoverOpen, setPopoverOpen] = useState(false);

  // Character limits based on industry standards
  const MIN_TITLE_LENGTH = 10;
  const MAX_TITLE_LENGTH = 100;
  const MIN_CONTENT_LENGTH = 20;
  const MAX_CONTENT_LENGTH = 2000;
  
  const [formData, setFormData] = useState({
    organization_id: '',
    swamiji_id: '',
    title: '',
    content: '',
    category: '',
  });

  // Fetch organizations
  const { data: organizations = [] } = useQuery({
    queryKey: ['organizations-approved'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('id, name')
        .eq('status', 'approved')
        .order('name');

      if (error) throw error;
      return data || [];
    },
  });

  // Fetch swamijis for selected organization
  const { data: swamijis = [] } = useQuery({
    queryKey: ['org-swamijis', formData.organization_id],
    queryFn: async () => {
      if (!formData.organization_id) return [];

      // Get all swamiji user IDs
      const { data: swamijiRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');

      if (rolesError) throw rolesError;
      if (!swamijiRoles || swamijiRoles.length === 0) return [];

      const swamijiUserIds = swamijiRoles.map(r => r.user_id);

      // Get profiles for those swamijis in the selected organization
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, bio, matta_affiliation')
        .in('user_id', swamijiUserIds)
        .eq('organization_id', formData.organization_id);

      if (profilesError) throw profilesError;
      return profiles || [];
    },
    enabled: !!formData.organization_id,
  });

  const createQuestionMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!user?.id) throw new Error('Not authenticated');

      // Get user profile for notification
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('user_id', user.id)
        .single();

      // Create question
      const { data: question, error: questionError } = await supabase
        .from('questions')
        .insert({
          user_id: user.id,
          organization_id: data.organization_id,
          swamiji_id: data.swamiji_id,
          title: data.title,
          content: data.content,
          category: data.category,
          status: 'pending',
        })
        .select()
        .single();

      if (questionError) throw questionError;

      // Notify swamiji and org admin
      await supabase.functions.invoke('notify-question-responders', {
        body: {
          questionId: question.id,
          organizationId: data.organization_id,
          swamijiId: data.swamiji_id,
          askerName: profile?.full_name || 'Someone',
          questionTitle: data.title,
        },
      });

      return question;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['questions'] });
      toast({
        title: "Question Submitted",
        description: "Your question has been sent to the swamiji and organization admin",
      });
      setFormData({
        organization_id: '',
        swamiji_id: '',
        title: '',
        content: '',
        category: '',
      });
      onSuccess?.();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createQuestionMutation.mutate(formData);
  };

  return isModal ? (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="organization">Organization *</Label>
        <Select
          value={formData.organization_id}
          onValueChange={(value) => setFormData({ ...formData, organization_id: value, swamiji_id: '' })}
          required
        >
          <SelectTrigger>
            <SelectValue placeholder="Select an organization" />
          </SelectTrigger>
          <SelectContent>
            {organizations.map((org) => (
              <SelectItem key={org.id} value={org.id}>
                {org.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {formData.organization_id && (
        <div>
          <Label>Select a Swamiji *</Label>
          {swamijis.length === 0 ? (
            <p className="text-sm text-muted-foreground mt-2">No swamijis available in this organization</p>
          ) : (
            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
              <PopoverTrigger asChild>
                <button
                  className={cn(
                    "w-full justify-between border rounded-md p-2 flex items-center bg-background text-foreground mt-2",
                    "hover:bg-muted"
                  )}
                >
                  {formData.swamiji_id
                    ? swamijis.find((s) => s.user_id === formData.swamiji_id)?.full_name
                    : "Select a swamiji..."}
                  <ChevronsUpDown className="h-4 w-4 opacity-50" />
                </button>
              </PopoverTrigger>

              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
                <Command>
                  <CommandEmpty>No swamijis available.</CommandEmpty>
                  <CommandGroup className="max-h-[300px] overflow-y-auto">
                    {swamijis.map((swami) => (
                      <CommandItem
                        key={swami.user_id}
                        onSelect={() => {
                          setFormData({ ...formData, swamiji_id: swami.user_id });
                          setPopoverOpen(false);
                        }}
                        className="cursor-pointer"
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            formData.swamiji_id === swami.user_id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <div className="flex-1">
                          <div className="font-medium">{swami.full_name}</div>
                          {swami.matta_affiliation && (
                            <div className="text-xs text-muted-foreground">{swami.matta_affiliation}</div>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </Command>
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <Label htmlFor="title">Question Title *</Label>
          <span className={cn(
            "text-xs font-medium",
            formData.title.length < MIN_TITLE_LENGTH 
              ? "text-destructive" 
              : formData.title.length > MAX_TITLE_LENGTH 
              ? "text-destructive" 
              : "text-muted-foreground"
          )}>
            {formData.title.length}/{MAX_TITLE_LENGTH}
          </span>
        </div>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value.slice(0, MAX_TITLE_LENGTH) })}
          placeholder="Brief title for your question (10-100 chars)"
          maxLength={MAX_TITLE_LENGTH}
          required
        />
        {formData.title.length > 0 && formData.title.length < MIN_TITLE_LENGTH && (
          <p className="text-xs text-destructive mt-1 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Title must be at least {MIN_TITLE_LENGTH} characters
          </p>
        )}
        {formData.title.length > MAX_TITLE_LENGTH && (
          <p className="text-xs text-destructive mt-1 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Title cannot exceed {MAX_TITLE_LENGTH} characters
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="category">Category</Label>
        <Input
          id="category"
          value={formData.category}
          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          placeholder="e.g., Spirituality, Philosophy, Practice"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <Label htmlFor="content">Your Question *</Label>
          <span className={cn(
            "text-xs font-medium",
            formData.content.length < MIN_CONTENT_LENGTH 
              ? "text-destructive" 
              : formData.content.length > MAX_CONTENT_LENGTH 
              ? "text-destructive" 
              : "text-muted-foreground"
          )}>
            {formData.content.length}/{MAX_CONTENT_LENGTH}
          </span>
        </div>
        <Textarea
          id="content"
          value={formData.content}
          onChange={(e) => setFormData({ ...formData, content: e.target.value.slice(0, MAX_CONTENT_LENGTH) })}
          placeholder="Describe your question in detail... (20-2000 chars)"
          rows={4}
          maxLength={MAX_CONTENT_LENGTH}
          required
        />
        {formData.content.length > 0 && formData.content.length < MIN_CONTENT_LENGTH && (
          <p className="text-xs text-destructive mt-1 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Question must be at least {MIN_CONTENT_LENGTH} characters
          </p>
        )}
        {formData.content.length > MAX_CONTENT_LENGTH && (
          <p className="text-xs text-destructive mt-1 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            Question cannot exceed {MAX_CONTENT_LENGTH} characters
          </p>
        )}
      </div>

      <Button
        type="submit"
        className="w-full mt-6"
        disabled={createQuestionMutation.isPending || !formData.organization_id || !formData.swamiji_id || formData.title.length < MIN_TITLE_LENGTH || formData.title.length > MAX_TITLE_LENGTH || formData.content.length < MIN_CONTENT_LENGTH || formData.content.length > MAX_CONTENT_LENGTH}
      >
        {createQuestionMutation.isPending ? 'Submitting...' : 'Submit Question'}
      </Button>
    </form>
  ) : (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5" />
          Ask a Question
        </CardTitle>
        <CardDescription>
          Submit your question to a swamiji from an organization
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="organization">Organization *</Label>
            <Select
              value={formData.organization_id}
              onValueChange={(value) => setFormData({ ...formData, organization_id: value, swamiji_id: '' })}
              required
        >
              <SelectTrigger>
                <SelectValue placeholder="Select an organization" />
              </SelectTrigger>
              <SelectContent>
                {organizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {formData.organization_id && (
            <div>
              <Label>Select a Swamiji *</Label>
              {swamijis.length === 0 ? (
                <p className="text-sm text-muted-foreground mt-2">No swamijis available in this organization</p>
              ) : (
                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                  <PopoverTrigger asChild>
                    <button
                      className={cn(
                        "w-full justify-between border rounded-md p-2 flex items-center bg-background text-foreground mt-2",
                        "hover:bg-muted"
                      )}
                    >
                      {formData.swamiji_id
                        ? swamijis.find((s) => s.user_id === formData.swamiji_id)?.full_name
                        : "Select a swamiji..."}
                      <ChevronsUpDown className="h-4 w-4 opacity-50" />
                    </button>
                  </PopoverTrigger>

                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
                    <Command>
                      <CommandEmpty>No swamijis available.</CommandEmpty>
                      <CommandGroup className="max-h-[300px] overflow-y-auto">
                        {swamijis.map((swami) => (
                          <CommandItem
                            key={swami.user_id}
                            onSelect={() => {
                              setFormData({ ...formData, swamiji_id: swami.user_id });
                              setPopoverOpen(false);
                            }}
                            className="cursor-pointer"
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                formData.swamiji_id === swami.user_id ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex-1">
                              <div className="font-medium">{swami.full_name}</div>
                              {swami.matta_affiliation && (
                                <div className="text-xs text-muted-foreground">{swami.matta_affiliation}</div>
                              )}
                              {swami.bio && (
                                <div className="text-xs text-muted-foreground line-clamp-1">{swami.bio}</div>
                              )}
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="title">Question Title *</Label>
              <span className={cn(
                "text-xs font-medium",
                formData.title.length < MIN_TITLE_LENGTH 
                  ? "text-destructive" 
                  : formData.title.length > MAX_TITLE_LENGTH 
                  ? "text-destructive" 
                  : "text-muted-foreground"
              )}>
                {formData.title.length}/{MAX_TITLE_LENGTH}
              </span>
            </div>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value.slice(0, MAX_TITLE_LENGTH) })}
              placeholder="Brief title for your question (10-100 chars)"
              maxLength={MAX_TITLE_LENGTH}
              required
            />
            {formData.title.length > 0 && formData.title.length < MIN_TITLE_LENGTH && (
              <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Title must be at least {MIN_TITLE_LENGTH} characters
              </p>
            )}
            {formData.title.length > MAX_TITLE_LENGTH && (
              <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Title cannot exceed {MAX_TITLE_LENGTH} characters
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="category">Category</Label>
            <Input
              id="category"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              placeholder="e.g., Spirituality, Philosophy, Practice"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="content">Your Question *</Label>
              <span className={cn(
                "text-xs font-medium",
                formData.content.length < MIN_CONTENT_LENGTH 
                  ? "text-destructive" 
                  : formData.content.length > MAX_CONTENT_LENGTH 
                  ? "text-destructive" 
                  : "text-muted-foreground"
              )}>
                {formData.content.length}/{MAX_CONTENT_LENGTH}
              </span>
            </div>
            <Textarea
              id="content"
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value.slice(0, MAX_CONTENT_LENGTH) })}
              placeholder="Describe your question in detail... (20-2000 chars)"
              rows={6}
              maxLength={MAX_CONTENT_LENGTH}
              required
            />
            {formData.content.length > 0 && formData.content.length < MIN_CONTENT_LENGTH && (
              <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Question must be at least {MIN_CONTENT_LENGTH} characters
              </p>
            )}
            {formData.content.length > MAX_CONTENT_LENGTH && (
              <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" />
                Question cannot exceed {MAX_CONTENT_LENGTH} characters
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full mt-6"
            disabled={createQuestionMutation.isPending || !formData.organization_id || !formData.swamiji_id || formData.title.length < MIN_TITLE_LENGTH || formData.title.length > MAX_TITLE_LENGTH || formData.content.length < MIN_CONTENT_LENGTH || formData.content.length > MAX_CONTENT_LENGTH}
          >
            {createQuestionMutation.isPending ? 'Submitting...' : 'Submit Question'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
