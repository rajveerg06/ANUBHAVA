import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { Calendar, Users, Video } from 'lucide-react';

interface UnifiedSessionRequestFormProps {
  onSuccess?: () => void;
}

export function UnifiedSessionRequestForm({ onSuccess }: UnifiedSessionRequestFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedSwami, setSelectedSwami] = useState('');
  const [requestType, setRequestType] = useState<'1-1' | 'group_session' | 'workshop'>('1-1');
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    datetime: '',
    maxAttendees: 50,
    registrationRequired: false,
  });

  // Fetch organizations
  const { data: organizations = [] } = useQuery({
    queryKey: ['organizations-approved'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('id, name, description')
        .eq('status', 'approved')
        .order('name');
      if (error) throw error;
      return data || [];
    }
  });

  // Fetch swamijis for selected organization
  const { data: swamijis = [] } = useQuery({
    queryKey: ['swamijis-org', selectedOrg],
    queryFn: async () => {
      if (!selectedOrg) return [];
      
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');
      
      if (roleError) throw roleError;
      const swamijiIds = roleData.map(r => r.user_id);
      
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('user_id, full_name, bio, email')
        .in('user_id', swamijiIds)
        .eq('organization_id', selectedOrg);
      
      if (profileError) throw profileError;
      return profiles || [];
    },
    enabled: !!selectedOrg
  });

  // Submit mutation
  const submitMutation = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (requestType === '1-1') {
        // Insert into private_sessions
        const { error } = await supabase.from('private_sessions').insert({
          seeker_id: user.id,
          swami_id: selectedSwami,
          title: formData.title,
          description: formData.description,
          preferred_datetime: formData.datetime,
          status: 'pending',
          duration_minutes: 60 // Default 1 hour duration
        });
        if (error) throw error;
        
        // Optionally invoke notification edge function for private session request
        await supabase.functions.invoke('notify-session-request', {
          body: {
            sessionId: null, // Will be added by backend
            sessionType: 'private_session',
            swamiId: selectedSwami,
            seekerId: user.id
          }
        }).catch(err => console.error('Notification error:', err));
      } else {
        // Insert into events as a seeker request
        const startDatetime = new Date(formData.datetime);
        const endDatetime = new Date(startDatetime.getTime() + 60 * 60 * 1000); // 1 hour duration
        
        const { error } = await supabase.from('events').insert({
          requested_by: user.id,
          created_by: selectedSwami, // Will be approved by this swamiji
          organization_id: selectedOrg, // Include organization
          event_type: requestType,
          is_private: privacy === 'private',
          request_status: 'pending',
          title: formData.title,
          description: formData.description,
          start_datetime: startDatetime.toISOString(),
          end_datetime: endDatetime.toISOString(),
          max_attendees: formData.maxAttendees,
          registration_required: formData.registrationRequired,
          is_virtual: true,
          status: 'scheduled'
        });
        if (error) throw error;
        
        // Optionally invoke notification edge function for event request
        await supabase.functions.invoke('notify-session-request', {
          body: {
            sessionId: null, // Will be added by backend
            sessionType: 'event',
            eventType: requestType,
            swamiId: selectedSwami,
            organizationId: selectedOrg,
            seekerId: user.id
          }
        }).catch(err => console.error('Notification error:', err));
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['all-events-data'] });
      queryClient.invalidateQueries({ queryKey: ['private-sessions'] });
      toast({
        title: "Request Submitted",
        description: `Your ${requestType === '1-1' ? 'private consultation' : 'event'} request has been submitted successfully`,
      });
      onSuccess?.();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await submitMutation.mutateAsync();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Request a Session or Event</CardTitle>
        <CardDescription>Choose the type of session you'd like to request</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Step 1: Organization Selection */}
        {step === 1 && (
          <div className="space-y-4">
            <Label>Select Organization</Label>
            <Select value={selectedOrg} onValueChange={setSelectedOrg}>
              <SelectTrigger>
                <SelectValue placeholder="Choose an organization" />
              </SelectTrigger>
              <SelectContent>
                {organizations.map(org => (
                  <SelectItem key={org.id} value={org.id}>
                    {org.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedOrg && (
              <Button onClick={() => setStep(2)} className="w-full">
                Continue to Swamiji Selection
              </Button>
            )}
          </div>
        )}

        {/* Step 2: Swamiji Selection */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Select Swamiji</Label>
              <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                Back
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {swamijis.map(swami => (
                <Card
                  key={swami.user_id}
                  className={`cursor-pointer transition-colors ${
                    selectedSwami === swami.user_id ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
                  }`}
                  onClick={() => setSelectedSwami(swami.user_id)}
                >
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>{swami.full_name[0]}</AvatarFallback>
                      </Avatar>
                      <div>
                        <CardTitle className="text-base">{swami.full_name}</CardTitle>
                        <CardDescription className="text-sm line-clamp-2">
                          {swami.bio || swami.email}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
            {selectedSwami && (
              <Button onClick={() => setStep(3)} className="w-full">
                Continue to Session Type
              </Button>
            )}
          </div>
        )}

        {/* Step 3: Request Type Selection */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>What type of session do you need?</Label>
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                Back
              </Button>
            </div>
            <RadioGroup value={requestType} onValueChange={(v: any) => setRequestType(v)}>
              <div className="flex items-start space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-accent" onClick={() => setRequestType('1-1')}>
                <RadioGroupItem value="1-1" id="one-on-one" />
                <Label htmlFor="one-on-one" className="cursor-pointer flex-1">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <Video className="h-4 w-4" />
                    1-1 Private Consultation
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Personal one-on-one session with the Swamiji
                  </div>
                </Label>
              </div>
              <div className="flex items-start space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-accent" onClick={() => setRequestType('group_session')}>
                <RadioGroupItem value="group_session" id="group" />
                <Label htmlFor="group" className="cursor-pointer flex-1">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <Users className="h-4 w-4" />
                    Group Session
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Interactive session with multiple participants
                  </div>
                </Label>
              </div>
              <div className="flex items-start space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-accent" onClick={() => setRequestType('workshop')}>
                <RadioGroupItem value="workshop" id="workshop" />
                <Label htmlFor="workshop" className="cursor-pointer flex-1">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <Calendar className="h-4 w-4" />
                    Workshop
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Educational workshop or training session
                  </div>
                </Label>
              </div>
            </RadioGroup>
            <Button onClick={() => setStep(4)} className="w-full">
              Continue
            </Button>
          </div>
        )}

        {/* Step 4: Privacy Selection (only for group/workshop) */}
        {step === 4 && requestType !== '1-1' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Event Visibility</Label>
              <Button variant="ghost" size="sm" onClick={() => setStep(3)}>
                Back
              </Button>
            </div>
            <RadioGroup value={privacy} onValueChange={(v: any) => setPrivacy(v)}>
              <div className="flex items-start space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-accent" onClick={() => setPrivacy('public')}>
                <RadioGroupItem value="public" id="public" />
                <Label htmlFor="public" className="cursor-pointer flex-1">
                  <div className="font-semibold mb-1">Public Event</div>
                  <div className="text-sm text-muted-foreground">
                    Visible to everyone, anyone can register
                  </div>
                </Label>
              </div>
              <div className="flex items-start space-x-3 p-4 border rounded-lg cursor-pointer hover:bg-accent" onClick={() => setPrivacy('private')}>
                <RadioGroupItem value="private" id="private" />
                <Label htmlFor="private" className="cursor-pointer flex-1">
                  <div className="font-semibold mb-1">Private Event</div>
                  <div className="text-sm text-muted-foreground">
                    Only invited users can see and register
                  </div>
                </Label>
              </div>
            </RadioGroup>
            <Button onClick={() => setStep(5)} className="w-full">
              Continue to Details
            </Button>
          </div>
        )}

        {/* Step 5: Session Details */}
        {(step === 4 && requestType === '1-1') || (step === 5 && requestType !== '1-1') ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Session Details</Label>
              <Button variant="ghost" size="sm" onClick={() => setStep(requestType === '1-1' ? 3 : 4)}>
                Back
              </Button>
            </div>
            <div>
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter session title"
              />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe your session request"
                rows={4}
              />
            </div>
            <div>
              <Label htmlFor="datetime">Preferred Date & Time</Label>
              <Input
                id="datetime"
                type="datetime-local"
                value={formData.datetime}
                onChange={e => setFormData(prev => ({ ...prev, datetime: e.target.value }))}
              />
            </div>
            
            {requestType !== '1-1' && (
              <>
                <div>
                  <Label htmlFor="max_attendees">Maximum Attendees</Label>
                  <Input
                    id="max_attendees"
                    type="number"
                    value={formData.maxAttendees}
                    onChange={e => setFormData(prev => ({ ...prev, maxAttendees: parseInt(e.target.value) }))}
                    min={1}
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="registration_required"
                    checked={formData.registrationRequired}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, registrationRequired: checked as boolean }))}
                  />
                  <Label htmlFor="registration_required">Require Registration</Label>
                </div>
              </>
            )}
            
            <Button onClick={handleSubmit} disabled={loading} className="w-full">
              {loading ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
