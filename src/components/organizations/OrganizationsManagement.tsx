import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ArrowLeft, ExternalLink, Filter, Building2, User, MapPin, Plus, UserCog } from 'lucide-react';
import { OrganizationDetailView } from './OrganizationDetailView';
import { MemberManagement } from './MemberManagement';
import { useToast } from '@/hooks/use-toast';

interface Organization {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  founded_year: number | null;
  website: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  image_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  swami_count?: number;
}

interface OrganizationsManagementProps {
  onBack: () => void;
  userRole?: 'facilitator' | 'organization_admin' | 'swamiji' | 'seeker';
}

export function OrganizationsManagement({ onBack, userRole = 'seeker' }: OrganizationsManagementProps) {
  const { toast } = useToast();
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [isDetailViewOpen, setIsDetailViewOpen] = useState(false);
  const [searchOrg, setSearchOrg] = useState('');
  const [searchSwami, setSearchSwami] = useState('');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isCreateOrgDialogOpen, setIsCreateOrgDialogOpen] = useState(false);
  const [isMemberManagementOpen, setIsMemberManagementOpen] = useState(false);
  const [selectedOrgForMembers, setSelectedOrgForMembers] = useState<string | null>(null);
  const [createOrgForm, setCreateOrgForm] = useState({
    name: '',
    description: '',
    location: '',
    contact_email: '',
    contact_phone: '',
    website: '',
    founded_year: '',
    status: 'pending'
  });

  // Fetch organizations
  const { data: organizations, isLoading } = useQuery({
    queryKey: ['organizations', userRole, searchOrg, searchSwami, statusFilter, locationFilter],
    queryFn: async () => {
      let query = supabase
        .from('organizations')
        .select('*')
        .order('name');

      // Only facilitators can see all statuses and apply filters
      if (userRole !== 'facilitator') {
        query = query.eq('status', 'approved');
      } else if (statusFilter !== 'all') {
        // Facilitator can filter by status
        query = query.eq('status', statusFilter);
      }

      // Apply organization name search filter
      if (searchOrg) {
        query = query.ilike('name', `%${searchOrg}%`);
      }

      // Apply location filter
      if (locationFilter !== 'all') {
        query = query.ilike('location', `%${locationFilter}%`);
      }

      const { data: orgsData, error } = await query;
      if (error) throw error;

      // Get swamiji counts
      const { data: swamiRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');

      const swamiUserIds = swamiRoles?.map(r => r.user_id) || [];

      // If searching by swami name, get matching swami user IDs first
      let filteredSwamiIds: string[] | null = null;
      if (searchSwami && swamiUserIds.length > 0) {
        const { data: matchingSwamis } = await supabase
          .from('profiles')
          .select('user_id')
          .in('user_id', swamiUserIds)
          .ilike('full_name', `%${searchSwami}%`);
        
        filteredSwamiIds = matchingSwamis?.map(s => s.user_id) || [];
        
        // If no swamis match the search, return empty array
        if (filteredSwamiIds.length === 0) {
          return [];
        }
      }

      const orgsWithCounts = await Promise.all(
        (orgsData || []).map(async (org) => {
          let swamiCount = 0;
          
          if (swamiUserIds.length > 0) {
            const { count } = await supabase
              .from('profiles')
              .select('*', { count: 'exact', head: true })
              .eq('organization_id', org.id)
              .in('user_id', swamiUserIds);
            
            swamiCount = count || 0;
          }

          return {
            ...org,
            swami_count: swamiCount
          };
        })
      );

      // Filter organizations by swami name if search is active
      let finalOrgs = orgsWithCounts;
      if (filteredSwamiIds !== null) {
        const { data: orgsWithMatchingSwamis } = await supabase
          .from('profiles')
          .select('organization_id')
          .in('user_id', filteredSwamiIds)
          .not('organization_id', 'is', null);
        
        const orgIdsWithMatchingSwamis = new Set(
          orgsWithMatchingSwamis?.map(p => p.organization_id) || []
        );
        
        finalOrgs = orgsWithCounts.filter(org => 
          orgIdsWithMatchingSwamis.has(org.id)
        );
      }

      return finalOrgs as Organization[];
    }
  });

  const handleViewDetails = (orgId: string) => {
    setSelectedOrgId(orgId);
    setIsDetailViewOpen(true);
  };

  const handleResetFilters = () => {
    setSearchOrg('');
    setSearchSwami('');
    setLocationFilter('all');
    setStatusFilter('all');
  };

  const handleCreateOrganization = async () => {
    try {
      const { error } = await supabase
        .from('organizations')
        .insert({
          name: createOrgForm.name,
          description: createOrgForm.description || null,
          location: createOrgForm.location || null,
          contact_email: createOrgForm.contact_email || null,
          contact_phone: createOrgForm.contact_phone || null,
          website: createOrgForm.website || null,
          founded_year: createOrgForm.founded_year ? parseInt(createOrgForm.founded_year) : null,
          status: createOrgForm.status,
        });

      if (error) throw error;

      toast({
        title: "Organization Created",
        description: "The organization has been created successfully",
      });

      setCreateOrgForm({
        name: '',
        description: '',
        location: '',
        contact_email: '',
        contact_phone: '',
        website: '',
        founded_year: '',
        status: 'pending'
      });
      setIsCreateOrgDialogOpen(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleManageMembers = (orgId: string) => {
    setSelectedOrgForMembers(orgId);
    setIsMemberManagementOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Organizations</h2>
        <div className="flex items-center gap-2">
          {userRole === 'facilitator' && (
            <>
              <Dialog open={isCreateOrgDialogOpen} onOpenChange={setIsCreateOrgDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Organization
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Create New Organization</DialogTitle>
                    <DialogDescription>
                      Add a new spiritual organization to the platform
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="org-name">Organization Name *</Label>
                        <Input
                          id="org-name"
                          value={createOrgForm.name}
                          onChange={(e) => setCreateOrgForm(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Enter organization name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="org-location">Location</Label>
                        <Input
                          id="org-location"
                          value={createOrgForm.location}
                          onChange={(e) => setCreateOrgForm(prev => ({ ...prev, location: e.target.value }))}
                          placeholder="City, State/Country"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="org-description">Description</Label>
                      <Input
                        id="org-description"
                        value={createOrgForm.description}
                        onChange={(e) => setCreateOrgForm(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Brief description of the organization"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="org-email">Contact Email</Label>
                        <Input
                          id="org-email"
                          type="email"
                          value={createOrgForm.contact_email}
                          onChange={(e) => setCreateOrgForm(prev => ({ ...prev, contact_email: e.target.value }))}
                          placeholder="contact@organization.com"
                        />
                      </div>
                      <div>
                        <Label htmlFor="org-phone">Contact Phone</Label>
                        <Input
                          id="org-phone"
                          value={createOrgForm.contact_phone}
                          onChange={(e) => setCreateOrgForm(prev => ({ ...prev, contact_phone: e.target.value }))}
                          placeholder="+1 (555) 123-4567"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="org-website">Website</Label>
                        <Input
                          id="org-website"
                          value={createOrgForm.website}
                          onChange={(e) => setCreateOrgForm(prev => ({ ...prev, website: e.target.value }))}
                          placeholder="https://organization.com"
                        />
                      </div>
                      <div>
                        <Label htmlFor="org-founded">Founded Year</Label>
                        <Input
                          id="org-founded"
                          type="number"
                          value={createOrgForm.founded_year}
                          onChange={(e) => setCreateOrgForm(prev => ({ ...prev, founded_year: e.target.value }))}
                          placeholder="2020"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="org-status">Status</Label>
                      <Select
                        value={createOrgForm.status}
                        onValueChange={(value) => setCreateOrgForm(prev => ({ ...prev, status: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="approved">Approved</SelectItem>
                          <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsCreateOrgDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleCreateOrganization} disabled={!createOrgForm.name}>
                      Create Organization
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )}
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <Card className="py-2">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Filter className="h-4 w-4" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0 px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Organization Name */}
            <div className="space-y-1">
              <Label htmlFor="search-org" className="flex items-center gap-2 text-xs">
                <Building2 className="h-3 w-3" />
                Organization Name
              </Label>
              <Input
                id="search-org"
                placeholder="Search organization..."
                value={searchOrg}
                onChange={(e) => setSearchOrg(e.target.value)}
                className="h-8 text-sm"
              />
            </div>

            {/* Location Filter */}
            <div className="space-y-1">
              <Label htmlFor="location-filter" className="flex items-center gap-2 text-xs">
                <MapPin className="h-3 w-3" />
                Location
              </Label>
              <Input
                id="location-filter"
                placeholder="Search location..."
                value={locationFilter === 'all' ? '' : locationFilter}
                onChange={(e) => setLocationFilter(e.target.value || 'all')}
                className="h-8 text-sm"
              />
            </div>

            {/* Swamiji Name */}
            <div className="space-y-1">
              <Label htmlFor="search-swami" className="flex items-center gap-2 text-xs">
                <User className="h-3 w-3" />
                Swamiji Name
              </Label>
              <Input
                id="search-swami"
                placeholder="Search swamiji..."
                value={searchSwami}
                onChange={(e) => setSearchSwami(e.target.value)}
                className="h-8 text-sm"
              />
            </div>

            {/* Status Filter - Only for facilitators */}
            {userRole === 'facilitator' && (
              <div className="space-y-1">
                <Label htmlFor="status-filter" className="text-xs">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="status-filter" className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Reset Filters Button */}
          <div className="flex justify-end mt-1.5">
            <Button variant="outline" size="sm" onClick={handleResetFilters} className="h-7 text-xs">
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Organizations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Organizations</CardTitle>
          <CardDescription>
            {isLoading ? 'Loading...' : `${organizations?.length || 0} organization(s) found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Founded</TableHead>
                  <TableHead>Swamis</TableHead>
                  {userRole === 'facilitator' && <TableHead>Status</TableHead>}
                  <TableHead>Website</TableHead>
                  {userRole === 'facilitator' && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={userRole === 'facilitator' ? 7 : 6} className="text-center py-8">
                      <p className="text-muted-foreground">Loading organizations...</p>
                    </TableCell>
                  </TableRow>
                ) : organizations && organizations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={userRole === 'facilitator' ? 7 : 6} className="text-center py-8">
                      <p className="text-muted-foreground">No organizations found.</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  organizations?.map((org) => (
                    <TableRow 
                      key={org.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(org.id)}
                    >
                      <TableCell className="font-medium">
                        <Button
                          variant="link"
                          className="p-0 h-auto font-medium text-left justify-start"
                          onClick={() => handleViewDetails(org.id)}
                        >
                          {org.name}
                        </Button>
                      </TableCell>
                      <TableCell>{org.location || '-'}</TableCell>
                      <TableCell className="text-muted-foreground">{org.founded_year || '-'}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-normal">
                          {org.swami_count || 0}
                        </Badge>
                      </TableCell>
                      {userRole === 'facilitator' && (
                        <TableCell>
                          <Badge 
                            variant={
                              org.status === 'approved' ? 'default' : 
                              org.status === 'pending' ? 'secondary' : 
                              'destructive'
                            }
                          >
                            {org.status}
                          </Badge>
                        </TableCell>
                      )}
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {org.website && (
                          <a
                            href={org.website.startsWith('http') ? org.website : `https://${org.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            Visit
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </TableCell>
                      {userRole === 'facilitator' && (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleManageMembers(org.id)}
                            className="gap-2"
                          >
                            <UserCog className="h-4 w-4" />
                            Manage Members
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {selectedOrgId && (
        <OrganizationDetailView
          organizationId={selectedOrgId}
          isOpen={isDetailViewOpen}
          onClose={() => setIsDetailViewOpen(false)}
          userRole={userRole}
        />
      )}

      {selectedOrgForMembers && (
        <Dialog open={isMemberManagementOpen} onOpenChange={setIsMemberManagementOpen}>
          <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle>Manage Organization Members</DialogTitle>
              <DialogDescription>
                Add and manage members for this organization
              </DialogDescription>
            </DialogHeader>
            <div className="overflow-y-auto max-h-[calc(90vh-120px)]">
              <MemberManagement organizationId={selectedOrgForMembers} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsMemberManagementOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export default OrganizationsManagement;
