import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { CalendarIcon, Clock, Users, Video, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface SessionSchedulerProps {
  onSessionCreated?: (sessionId: string) => void;
}

interface SessionForm {
  title: string;
  description: string;
  date: Date | undefined;
  time: string;
  duration: number;
  maxParticipants: number;
  sessionType: 'public' | 'private';
  eventType: 'workshop' | 'retreat' | 'meditation' | 'group_session' | 'live_session' | 'satsang' | 'ceremony' | 'lecture' | 'other';
}

const SessionScheduler: React.FC<SessionSchedulerProps> = ({ onSessionCreated }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isCreating, setIsCreating] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [form, setForm] = useState<SessionForm>({
    title: '',
    description: '',
    date: undefined,
    time: '',
    duration: 60,
    maxParticipants: 50,
    sessionType: 'public',
    eventType: 'live_session'
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.date || !form.time) return;

    setIsCreating(true);
    try {
      // Fetch user's profile to get organization_id
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('user_id', user.id)
        .single();

      // Combine date and time
      const [hours, minutes] = form.time.split(':').map(Number);
      const sessionDateTime = new Date(form.date);
      sessionDateTime.setHours(hours, minutes, 0, 0);

      // Calculate end datetime
      const endDateTime = new Date(sessionDateTime.getTime() + form.duration * 60000);
      
      // Create session in events table (for group/public sessions)
      const { data, error } = await supabase
        .from('events')
        .insert({
          title: form.title,
          description: form.description,
          start_datetime: sessionDateTime.toISOString(),
          end_datetime: endDateTime.toISOString(),
          event_type: form.eventType,
          is_private: form.sessionType === 'private',
          // Automatically enable registration for private events
          registration_required: form.sessionType === 'private',
          is_virtual: true,
          created_by: user.id,
          organization_id: profile?.organization_id || null,
          status: 'scheduled'
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Session Scheduled",
        description: `${form.title} has been scheduled for ${format(sessionDateTime, 'PPP p')}`,
      });

      // Reset form
      setForm({
        title: '',
        description: '',
        date: undefined,
        time: '',
        duration: 60,
        maxParticipants: 50,
        sessionType: 'public',
        eventType: 'live_session'
      });
      setShowForm(false);

      onSessionCreated?.(data.id);
    } catch (error) {
      console.error('Error creating session:', error);
      toast({
        title: "Error",
        description: "Failed to schedule session. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  if (!showForm) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <Video className="h-12 w-12 text-primary mx-auto" />
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Schedule Live Session</h3>
              <p className="text-sm text-muted-foreground">
                Create a new live video session for spiritual guidance
              </p>
            </div>
            <Button onClick={() => setShowForm(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Schedule New Session
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Session Title</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Evening Spiritual Discourse"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Brief description of the session content..."
                rows={3}
              />
            </div>
          </div>

          {/* Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {form.date ? format(form.date, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={form.date}
                    onSelect={(date) => setForm({ ...form, date })}
                    disabled={(date) => date < new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label htmlFor="time">Time</Label>
              <Input
                id="time"
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                required
              />
            </div>
          </div>

          {/* Session Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Select
                value={form.duration.toString()}
                onValueChange={(value) => setForm({ ...form, duration: Number(value) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                  <SelectItem value="90">1.5 hours</SelectItem>
                  <SelectItem value="120">2 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxParticipants">Max Devotees</Label>
              <Select
                value={form.maxParticipants.toString()}
                onValueChange={(value) => setForm({ ...form, maxParticipants: Number(value) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10 devotees</SelectItem>
                  <SelectItem value="25">25 devotees</SelectItem>
                  <SelectItem value="50">50 devotees</SelectItem>
                  <SelectItem value="100">100 devotees</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sessionType">Session Type</Label>
              <Select
                value={form.sessionType}
                onValueChange={(value: 'public' | 'private') => setForm({ ...form, sessionType: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">Public Session</SelectItem>
                  <SelectItem value="private">Private Session</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="eventType">Event Type</Label>
              <Select
                value={form.eventType}
                onValueChange={(value: any) => setForm({ ...form, eventType: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="live_session">Live Session</SelectItem>
                  <SelectItem value="satsang">Satsang</SelectItem>
                  <SelectItem value="workshop">Workshop</SelectItem>
                  <SelectItem value="meditation">Meditation</SelectItem>
                  <SelectItem value="ceremony">Ceremony</SelectItem>
                  <SelectItem value="lecture">Lecture</SelectItem>
                  <SelectItem value="group_session">Group Session</SelectItem>
                  <SelectItem value="retreat">Retreat</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Session Preview */}
          <div className="p-4 bg-muted rounded-lg space-y-2">
            <h4 className="font-medium">Session Preview</h4>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="gap-1">
                <CalendarIcon className="h-3 w-3" />
                {form.date ? format(form.date, "MMM d, yyyy") : "Date not set"}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Clock className="h-3 w-3" />
                {form.time || "Time not set"}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Users className="h-3 w-3" />
                Max {form.maxParticipants} devotees
              </Badge>
              <Badge variant={form.sessionType === 'public' ? 'default' : 'outline'}>
                {form.sessionType === 'public' ? 'Public' : 'Private'}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Video className="h-3 w-3" />
                {form.eventType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </Badge>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isCreating || !form.title || !form.date || !form.time}
            >
              {isCreating ? "Scheduling..." : "Schedule Session"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
};

export default SessionScheduler;