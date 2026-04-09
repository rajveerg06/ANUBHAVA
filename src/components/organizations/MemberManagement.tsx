import React, { useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, Mail, Phone, User, Shield, UserCog, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/components/auth/AuthContext';
import { getRoleDisplayName } from '@/lib/constants/roleDisplayNames';

interface MemberManagementProps {
  organizationId: string;
}

export function MemberManagement({ organizationId }: MemberManagementProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateSwamjiDialogOpen, setIsCreateSwamjiDialogOpen] = useState(false);

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['organization-members', organizationId],
    queryFn: async () => {
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Get roles for all members
      const userIds = profiles?.map(p => p.user_id) || [];
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role')
        .in('user_id', userIds);

      // Combine profiles with roles
      return profiles?.map(profile => ({
        ...profile,
        role: roles?.find(r => r.user_id === profile.user_id)?.role || 'seeker'
      })) || [];
    },
    enabled: !!organizationId
  });

  // Delete member mutation
  const deleteMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      // Call the delete-user edge function to completely remove the user from auth
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { userId: userId }
      });

      if (error) {
        console.error('Error calling delete-user function:', error);
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      console.log('User deleted successfully from auth');
    },
    onSuccess: () => {
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['organization-members', organizationId] });
        queryClient.invalidateQueries({ queryKey: ['org-swamijis', organizationId] });
      }, 100);
      toast({
        title: "Member Deleted",
        description: "The member has been removed from the organization",
      });
    },
    onError: (error: any) => {
      console.error('Delete member error:', error);
      toast({
        title: "Delete Failed",
        description: error.message || "An error occurred while deleting the member",
        variant: "destructive",
      });
    },
  });

  const filteredMembers = members.filter(member =>
    member.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    member.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'facilitator': return 'default';
      case 'organization_admin': return 'secondary';
      case 'swamiji': return 'outline';
      default: return 'outline';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'facilitator': return <Shield className="h-4 w-4" />;
      case 'organization_admin': return <UserCog className="h-4 w-4" />;
      case 'swamiji': return <User className="h-4 w-4" />;
      default: return <User className="h-4 w-4" />;
    }
  };

  const formatRole = (role: string) => {
    return getRoleDisplayName(role);
  };

  // Create Swamji Form Component
  const CreateSwamjiForm = () => {
    const [formData, setFormData] = useState({
      email: '',
      full_name: '',
      mobile_number: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsSubmitting(true);

      try {
        console.log('Creating swamji account for:', formData.email);
        
        // Create the user account
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email: formData.email,
          password: 'Anubhava123!', // Default easy password for swamijis
          options: {
            data: {
              full_name: formData.full_name,
              organization_id: organizationId,
              role: 'swamiji' // Pass the role in metadata so the trigger creates the correct role
            },
            emailRedirectTo: 'https://anubhava.app/auth'
          }
        });

        if (authError) {
          console.error('Auth signup error:', authError);
          throw authError;
        }

        if (!authData.user) {
          throw new Error('User creation failed - no user returned');
        }

        console.log('User created successfully:', authData.user.id);

        // Create profile
        const { error: profileError } = await supabase
          .from('profiles')
          .insert({
            user_id: authData.user.id,
            full_name: formData.full_name,
            email: formData.email,
            mobile_number: formData.mobile_number,
            organization_id: organizationId
          });

        if (profileError) {
          console.error('Profile creation error:', profileError);
          throw profileError;
        }

        console.log('Profile created successfully');

        // Assign swamiji role (in case the trigger didn't create it)
        const { error: roleError } = await supabase
          .from('user_roles')
          .upsert({
            user_id: authData.user.id,
            role: 'swamiji'
          }, {
            onConflict: 'user_id,role'
          });

        if (roleError) {
          console.error('Role assignment error:', roleError);
          // Don't throw here as the role might already exist from the trigger
          console.log('Role might already exist, continuing...');
        } else {
          console.log('Role assigned successfully: swamiji');
        }

        toast({
          title: "Swamji Created",
          description: `Swamji account created for ${formData.full_name}. They will receive an email to set their password.`,
        });

        setFormData({ email: '', full_name: '', mobile_number: '' });
        setIsCreateSwamjiDialogOpen(false);
        
        // Refresh members list and swamijis list
        queryClient.invalidateQueries({ queryKey: ['organization-members', organizationId] });
        queryClient.invalidateQueries({ queryKey: ['org-swamijis', organizationId] });
      } catch (error: any) {
        console.error('Swamji creation failed:', error);
        toast({
          title: "Error Creating Swamji",
          description: error.message,
          variant: "destructive",
        });
      } finally {
        setIsSubmitting(false);
      }
    };

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="full_name">Full Name</Label>
          <Input
            id="full_name"
            value={formData.full_name}
            onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
            placeholder="Enter swamji's full name"
            required
          />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
            placeholder="Enter email address"
            required
          />
        </div>
        <div>
          <Label htmlFor="mobile_number">Mobile Number</Label>
          <Input
            id="mobile_number"
            value={formData.mobile_number}
            onChange={(e) => setFormData(prev => ({ ...prev, mobile_number: e.target.value }))}
            placeholder="Enter mobile number"
          />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsCreateSwamjiDialogOpen(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create Swamji'}
          </Button>
        </div>
      </form>
    );
  };

  if (isLoading) {
    return (
      <div className="w-full flex items-center justify-center p-8">
        <div className="text-lg">Loading members...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Organization Members
              </CardTitle>
              <CardDescription>
                View and manage members of your organization
              </CardDescription>
            </div>
            <Dialog open={isCreateSwamjiDialogOpen} onOpenChange={setIsCreateSwamjiDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Swamji
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Swamji</DialogTitle>
                </DialogHeader>
                <CreateSwamjiForm />
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search members by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Members Table */}
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      No members found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={undefined} />
                            <AvatarFallback>
                              {member.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">{member.full_name}</div>
                            <div className="text-sm text-muted-foreground">{member.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(member.role)} className="flex items-center gap-1 w-fit">
                          {getRoleIcon(member.role)}
                          {formatRole(member.role)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="h-3 w-3 text-muted-foreground" />
                            {member.email}
                          </div>
                          {member.mobile_number && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              {member.mobile_number}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(member.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            if (member.role === 'organization_admin') {
                              toast({
                                title: "Cannot Delete Admin",
                                description: "Organization admins cannot be deleted through this interface",
                                variant: "destructive",
                              });
                              return;
                            }
                            if (member.user_id === user?.id) {
                              toast({
                                title: "Cannot Delete Yourself",
                                description: "You cannot delete your own account",
                                variant: "destructive",
                              });
                              return;
                            }
                            if (confirm(`Are you sure you want to remove ${member.full_name} from the organization? This action cannot be undone.`)) {
                              deleteMemberMutation.mutate(member.id);
                            }
                          }}
                          disabled={deleteMemberMutation.isPending}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Summary */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="text-sm text-muted-foreground">
              Showing {filteredMembers.length} of {members.length} members
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
