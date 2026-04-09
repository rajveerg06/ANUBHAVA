import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Building2, 
  Users, 
  Calendar, 
  MapPin, 
  Mail, 
  Phone, 
  Globe, 
  Copy,
  ExternalLink,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';

interface OrganizationDetailViewProps {
  organizationId: string;
  isOpen: boolean;
  onClose: () => void;
  userRole?: 'facilitator' | 'organization_admin' | 'swamiji' | 'seeker';
}

interface Organization {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website: string | null;
  founded_year: number | null;
  image_url: string | null;
  status: string;
  created_at: string;
}

interface Swami {
  user_id: string;
  full_name: string;
  email: string;
  bio: string | null;
}

export function OrganizationDetailView({ 
  organizationId, 
  isOpen, 
  onClose, 
  userRole = 'seeker' 
}: OrganizationDetailViewProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedSwamiForSession, setSelectedSwamiForSession] = useState<Swami | null>(null);
  const [sessionRequestDialogOpen, setSessionRequestDialogOpen] = useState(false);
  const [sessionFormData, setSessionFormData] = useState({
    session_type: 'one_on_one',
    title: '',
    description: '',
    preferred_datetime: '',
  });
  const [submittingSession, setSubmittingSession] = useState(false);
  const queryClient = useQueryClient();

  // Fetch organization details
  const { data: organization, isLoading: orgLoading } = useQuery({
    queryKey: ['organization-detail', organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', organizationId)
        .single();
      
      if (error) throw error;
      return data as Organization;
    },
    enabled: isOpen && !!organizationId
  });

  // Fetch swamijis
  const { data: swamijis, isLoading: swamijiLoading } = useQuery({
    queryKey: ['organization-swamijis', organizationId],
    queryFn: async () => {
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');

      if (roleError) throw roleError;

      const swamijiIds = roleData.map(r => r.user_id);

      const { data, error } = await supabase
        .from('profiles')
        .select('user_id, full_name, email, bio')
        .eq('organization_id', organizationId)
        .in('user_id', swamijiIds);

      if (error) throw error;
      return data as Swami[];
    },
    enabled: isOpen && activeTab === 'swamijis' && !!organizationId
  });

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const handleRequestSession = async (swami: Swami) => {
    setSelectedSwamiForSession(swami);
    setSessionRequestDialogOpen(true);
  };

  const handleSubmitSessionRequest = async () => {
    if (!selectedSwamiForSession) return;
    
    setSubmittingSession(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: newSession, error } = await supabase
        .from('private_sessions')
        .insert({
          seeker_id: user.id,
          swami_id: selectedSwamiForSession.user_id,
          title: sessionFormData.title,
          description: sessionFormData.description,
          preferred_datetime: sessionFormData.preferred_datetime || null,
          status: 'pending',
          duration_minutes: 60,
        })
        .select()
        .single();

      if (error) throw error;

      // Notify swamiji and org admin
      await supabase.functions.invoke('notify-session-request', {
        body: {
          sessionRequestId: newSession?.id,
          seekerId: user.id,
          swamijiId: selectedSwamiForSession.user_id,
          title: sessionFormData.title,
        },
      });

      toast.success('Session request sent successfully!');
      
      // Reset form and close dialog
      setSessionFormData({
        session_type: 'one_on_one',
        title: '',
        description: '',
        preferred_datetime: '',
      });
      setSessionRequestDialogOpen(false);
      setSelectedSwamiForSession(null);
    } catch (error: any) {
      toast.error(error.message || 'Failed to request session');
    } finally {
      setSubmittingSession(false);
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'approved':
        return 'default';
      case 'pending':
        return 'secondary';
      case 'rejected':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  if (orgLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl">
          <div className="flex items-center justify-center py-12">
            <p className="text-muted-foreground">Loading organization details...</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!organization) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="bg-gradient-sunrise text-white px-6 py-4 rounded-t-lg shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4 flex-1">
              <Avatar className="h-16 w-16 shrink-0">
                <AvatarImage src={organization.image_url || undefined} alt={organization.name} />
                <AvatarFallback className="bg-white/20 text-white text-xl">
                  {organization.name.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <DialogTitle className="text-2xl mb-1 text-white">{organization.name}</DialogTitle>
                <DialogDescription className="flex flex-col gap-2 text-sm text-white/90">
                  {organization.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4 shrink-0" />
                      {organization.location}
                    </span>
                  )}
                  {organization.founded_year && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-4 w-4 shrink-0" />
                      Founded {organization.founded_year}
                    </span>
                  )}
                </DialogDescription>
              </div>
            </div>
            {userRole === 'facilitator' && (
              <Badge variant={getStatusBadgeVariant(organization.status)} className="shrink-0">
                {organization.status}
              </Badge>
            )}
          </div>
        </DialogHeader>
        
        <div className="overflow-y-auto flex-1 px-6 py-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-0">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="swamijis">Swamijis</TabsTrigger>
            <TabsTrigger value="contact">Contact</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overview" className="space-y-6 mt-6">
            {/* Description */}
            <div>
              <h4 className="font-semibold text-lg mb-3 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                About Organization
              </h4>
              <p className="text-muted-foreground leading-relaxed">
                {organization.description || 'No description available for this organization.'}
              </p>
            </div>
            
            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Swamijis</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    <div className="text-3xl font-bold">{swamijis?.length || 0}</div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Founded</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    <div className="text-3xl font-bold">
                      {organization.founded_year || 'N/A'}
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-3">
                  <CardDescription>Location</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-primary" />
                    <div className="text-lg font-semibold truncate">
                      {organization.location || 'N/A'}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="swamijis" className="space-y-4 mt-6">
            {swamijiLoading ? (
              <div className="flex items-center justify-center py-8">
                <p className="text-muted-foreground">Loading swamijis...</p>
              </div>
            ) : swamijis && swamijis.length > 0 ? (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Bio</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {swamijis.map((swami) => (
                      <TableRow key={swami.user_id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="bg-primary/10 text-primary text-xs">
                                {swami.full_name.substring(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            {swami.full_name}
                          </div>
                        </TableCell>
                        <TableCell>
                          <a href={`mailto:${swami.email}`} className="text-primary hover:underline flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {swami.email}
                          </a>
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-xs truncate">
                          {swami.bio || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {/* Request Session button removed for all users */}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No swamijis associated with this organization yet.</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="contact" className="space-y-4 mt-6">
              {organization.contact_email && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Mail className="h-4 w-4 text-primary" />
                      Email Address
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between">
                    <span className="text-muted-foreground">{organization.contact_email}</span>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => copyToClipboard(organization.contact_email!, 'Email')}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              )}
              
              {organization.contact_phone && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Phone className="h-4 w-4 text-primary" />
                      Phone Number
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between">
                    <span className="text-muted-foreground">{organization.contact_phone}</span>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => copyToClipboard(organization.contact_phone!, 'Phone')}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              )}
              
              {organization.website && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" />
                      Website
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between">
                    <a 
                      href={organization.website.startsWith('http') ? organization.website : `https://${organization.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      {organization.website}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => copyToClipboard(organization.website!, 'Website')}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              )}
              
              {!organization.contact_email && !organization.contact_phone && !organization.website && (
                <div className="text-center py-8 text-muted-foreground">
                  <Mail className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No contact information available for this organization.</p>
                </div>
              )}
          </TabsContent>
        </Tabs>
        </div>
        
        <DialogFooter className="px-6 py-4 bg-muted border-t shrink-0">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>

        {/* Session Request Dialog */}
        <Dialog open={sessionRequestDialogOpen} onOpenChange={setSessionRequestDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0">
            <DialogHeader className="bg-gradient-sunrise text-white px-6 py-4 rounded-t-lg shrink-0">
              <DialogTitle className="text-white">Request a Session</DialogTitle>
              <DialogDescription className="text-white/90">
                Connect with {selectedSwamiForSession?.full_name} from {organization?.name}
              </DialogDescription>
            </DialogHeader>
            
            <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
              {/* Session Type */}
              <div>
                <Label htmlFor="session-type">Session Type</Label>
                <select 
                  id="session-type"
                  value={sessionFormData.session_type}
                  onChange={(e) => setSessionFormData({...sessionFormData, session_type: e.target.value})}
                  className="w-full px-3 py-2 border border-input rounded-md bg-background"
                >
                  <option value="one_on_one">One on One</option>
                  <option value="group">Group</option>
                  <option value="workshop">Workshop</option>
                </select>
              </div>

              {/* Title */}
              <div>
                <Label htmlFor="session-title">Session Title *</Label>
                <Input
                  id="session-title"
                  placeholder="e.g., Meditation Guidance"
                  value={sessionFormData.title}
                  onChange={(e) => setSessionFormData({...sessionFormData, title: e.target.value})}
                />
              </div>

              {/* Description */}
              <div>
                <Label htmlFor="session-description">Description</Label>
                <Textarea
                  id="session-description"
                  placeholder="Describe what you'd like to discuss or learn..."
                  value={sessionFormData.description}
                  onChange={(e) => setSessionFormData({...sessionFormData, description: e.target.value})}
                  rows={4}
                />
              </div>

              {/* Preferred Date & Time */}
              <div>
                <Label htmlFor="preferred-datetime">Preferred Date & Time</Label>
                <Input
                  id="preferred-datetime"
                  type="datetime-local"
                  value={sessionFormData.preferred_datetime}
                  onChange={(e) => setSessionFormData({...sessionFormData, preferred_datetime: e.target.value})}
                />
              </div>
            </div>

            <DialogFooter className="px-6 py-4 bg-muted border-t shrink-0">
              <Button 
                variant="outline" 
                onClick={() => setSessionRequestDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSubmitSessionRequest}
                disabled={!sessionFormData.title || submittingSession}
              >
                {submittingSession ? 'Sending...' : 'Request Session'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

export default OrganizationDetailView;
