import React, { useState, startTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, ArrowLeft } from 'lucide-react';
import { EventCalendar } from '@/components/events/EventCalendar';
import { EventForm } from '@/components/events/EventForm';
import { UnifiedSessionRequestForm } from '@/components/sessions/UnifiedSessionRequestForm';
import PageHeader from '@/components/layout/PageHeader';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase as supabaseClient } from '@/integrations/supabase/client';

export default function Calendar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  // Get user's role
  const { data: userRole } = useQuery({
    queryKey: ['user-role'],
    queryFn: async () => {
      const { data: { user } } = await supabaseClient.auth.getUser();
      if (!user) return 'seeker';

      const { data: roles } = await supabaseClient
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

      return roles?.find(r => ['swamiji', 'facilitator', 'organization_admin', 'seeker'].includes(r.role))?.role || 'seeker';
    }
  });

  return (
    <div className="flex flex-col h-screen w-full bg-background">
      <PageHeader />
      <main className="flex-1 overflow-y-auto w-full">
        <div className="max-w-7xl mx-auto px-6 py-8 pt-20 w-full">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-bold">Spiritual Events</h2>
            <div className="flex items-center gap-2">
              {userRole !== 'seeker' && (
              <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-3 w-3 mr-1" />
                    Create Event
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] p-0 overflow-hidden">
                  <div className="bg-primary text-white py-3 px-6">
                    <h2 className="text-lg font-bold">Create New Event</h2>
                  </div>
                  <div className="px-6 py-4 overflow-y-auto max-h-[calc(90vh-60px)]">
                    <EventForm
                      onSuccess={() => {
                        setIsCreateDialogOpen(false);
                        startTransition(() => {
                          void queryClient.invalidateQueries({ queryKey: ['events'] });
                        });
                      }}
                    />
                  </div>
                </DialogContent>
              </Dialog>
              )}
              <Button variant="outline" onClick={() => navigate('/')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
            </div>
          </div>
          <EventCalendar />
        </div>
      </main>

      {/* Request Session Modal - Hidden for now */}
      <Dialog open={showRequestForm} onOpenChange={setShowRequestForm}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-0">
          <DialogHeader className="bg-gradient-sunrise text-white px-6 py-4 rounded-t-lg shrink-0">
            <DialogTitle className="text-white">Request a Session</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 px-6 py-4">
            <UnifiedSessionRequestForm 
              onSuccess={() => setShowRequestForm(false)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
