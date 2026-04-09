import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Calendar, User } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface SessionRequestFormProps {
  onSuccess?: () => void;
  isModal?: boolean;
}

export function SessionRequestForm({ onSuccess, isModal }: SessionRequestFormProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    organization_id: '',
    swamiji_id: '',
    session_type: 'one_on_one',
    title: '',
    description: '',
    preferred_datetime: '',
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

  // Auto-select swamiji if there's only one
  useEffect(() => {
    if (swamijis.length === 1 && !formData.swamiji_id) {
      setFormData(prev => ({ ...prev, swamiji_id: swamijis[0].user_id }));
    }
  }, [swamijis, formData.swamiji_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: newSession, error } = await supabase
        .from('private_sessions')
        .insert({
          seeker_id: user.id,
          swami_id: formData.swamiji_id,
          session_type: formData.session_type,
          title: formData.title,
          description: formData.description,
          preferred_datetime: formData.preferred_datetime || null,
          scheduled_at: formData.preferred_datetime || new Date().toISOString(),
          status: 'pending',
          duration_minutes: 60,
          max_participants: 50,
        })
        .select()
        .single();

      if (error) throw error;

      // Notify swamiji and org admin
      await supabase.functions.invoke('notify-session-request', {
        body: {
          sessionRequestId: newSession?.id,
          seekerId: user.id,
          swamijiId: formData.swamiji_id,
          title: formData.title,
        },
      });

      toast({
        title: "Request Sent",
        description: "Your session request has been sent to the Swamiji and organization admin",
      });

      // Reset form
      setFormData({
        organization_id: '',
        swamiji_id: '',
        session_type: 'one_on_one',
        title: '',
        description: '',
        preferred_datetime: '',
      });

      onSuccess?.();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return isModal ? (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="organization">Organization *</Label>
        <Select
          value={formData.organization_id}
          onValueChange={(value) => setFormData({ ...formData, organization_id: value, swamiji_id: '' })}
          required
        >
          <SelectTrigger className="bg-background">
            <SelectValue placeholder="Select an organization" />
          </SelectTrigger>
          <SelectContent className="bg-background z-50">
            {organizations.map((org) => (
              <SelectItem key={org.id} value={org.id}>
                {org.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {formData.organization_id && (
        <div className="space-y-2">
          <Label>Select a Swamiji *</Label>
          {swamijis.length === 0 ? (
            <p className="text-sm text-muted-foreground mt-2">No swamijis available in this organization</p>
          ) : (
            <div className="space-y-2 mt-2">
              {swamijis.map((swami: any) => (
                <div
                  key={swami.user_id}
                  className={`p-3 border rounded-lg cursor-pointer transition-all hover:shadow-md ${
                    formData.swamiji_id === swami.user_id
                      ? 'border-primary bg-primary/5'
                      : 'border-border'
                  }`}
                  onClick={() => setFormData({ ...formData, swamiji_id: swami.user_id })}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10 shrink-0">
                      <AvatarFallback>
                        <User className="h-5 w-5" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm text-foreground">{swami.full_name}</h4>
                      {swami.matta_affiliation && (
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {swami.matta_affiliation}
                        </p>
                      )}
                      {swami.bio && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {swami.bio}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="session-type">Session Type</Label>
        <Select value={formData.session_type} onValueChange={(value) => setFormData({ ...formData, session_type: value })}>
          <SelectTrigger className="bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-background">
            <SelectItem value="one_on_one">One-on-One Session</SelectItem>
            <SelectItem value="group">Group Session</SelectItem>
            <SelectItem value="workshop">Workshop</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="title">Session Title *</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          placeholder="What would you like to discuss?"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Provide more details about your request..."
          rows={3}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="preferred-datetime">Preferred Date & Time (Optional)</Label>
        <Input
          id="preferred-datetime"
          type="datetime-local"
          value={formData.preferred_datetime}
          onChange={(e) => setFormData({ ...formData, preferred_datetime: e.target.value })}
        />
      </div>

      <Button
        type="submit"
        disabled={!formData.title || !formData.organization_id || !formData.swamiji_id || loading}
        className="w-full"
      >
        {loading ? 'Sending Request...' : 'Send Request'}
      </Button>
    </form>
  ) : (
    <Card>
      <CardHeader>
        <CardTitle>Request a Session</CardTitle>
        <CardDescription>
          Connect with a Swamiji for spiritual guidance
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="organization">Organization *</Label>
            <Select
              value={formData.organization_id}
              onValueChange={(value) => setFormData({ ...formData, organization_id: value, swamiji_id: '' })}
              required
            >
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Select an organization" />
              </SelectTrigger>
              <SelectContent className="bg-background z-50">
                {organizations.map((org) => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {formData.organization_id && (
            <div className="space-y-2">
              <Label>Select a Swamiji *</Label>
              {swamijis.length === 0 ? (
                <p className="text-sm text-muted-foreground mt-2">No swamijis available in this organization</p>
              ) : (
                <div className="grid gap-3 mt-2">
                  {swamijis.map((swami: any) => (
                    <Card
                      key={swami.user_id}
                      className={`cursor-pointer transition-all hover:shadow-md ${
                        formData.swamiji_id === swami.user_id
                          ? 'border-primary bg-primary/5'
                          : 'border-border'
                      }`}
                      onClick={() => setFormData({ ...formData, swamiji_id: swami.user_id })}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <Avatar className="h-12 w-12">
                            <AvatarFallback>
                              <User className="h-6 w-6" />
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-foreground">{swami.full_name}</h4>
                            {swami.matta_affiliation && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {swami.matta_affiliation}
                              </p>
                            )}
                            {swami.bio && (
                              <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                                {swami.bio}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="session_type">Session Type</Label>
            <Select
              value={formData.session_type}
              onValueChange={(value) => setFormData({ ...formData, session_type: value })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background z-50">
                <SelectItem value="one_on_one">One-on-One Session</SelectItem>
                <SelectItem value="group">Group Session</SelectItem>
                <SelectItem value="open_forum">Open Forum</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">Session Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="What would you like to discuss?"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Provide more details about your request..."
              rows={4}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="preferred_datetime">Preferred Date & Time (Optional)</Label>
            <div className="relative">
              <Input
                id="preferred_datetime"
                type="datetime-local"
                value={formData.preferred_datetime}
                onChange={(e) => setFormData({ ...formData, preferred_datetime: e.target.value })}
                className="pl-10"
              />
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
          </div>

          <Button 
            type="submit" 
            className="w-full" 
            disabled={loading || !formData.organization_id || !formData.swamiji_id}
          >
            {loading ? 'Sending Request...' : 'Send Request'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
