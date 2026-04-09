import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { Search, MapPin, Calendar, Users, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Organization {
  id: string;
  name: string;
  description: string;
  location: string;
  founded_year: number;
  website: string;
  swami_count?: number;
}

interface Swami {
  id: string;
  full_name: string;
  bio: string;
  position: string;
  organization_name: string;
  organization_id: string;
  is_primary: boolean;
}

const OrganizationSearch = () => {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [swamis, setSwamiData] = useState<Swami[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'organizations' | 'swamis'>('organizations');
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);

  const searchOrganizations = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('organizations')
        .select('*')
        .eq('status', 'approved');

      if (searchTerm) {
        query = query.or(`name.ilike.%${searchTerm}%,location.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`);
      }

      const { data, error } = await query.order('name');

      if (error) throw error;

      // Get swamiji user IDs
      const { data: swamiRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');

      const swamiUserIds = swamiRoles?.map(r => r.user_id) || [];

      // Get swami counts for each organization using profiles.organization_id
      const orgsWithCounts = await Promise.all(
        (data || []).map(async (org) => {
          let swamiCount = 0;
          
          if (swamiUserIds.length > 0) {
            const { count } = await supabase
              .from('profiles')
              .select('id', { count: 'exact', head: true })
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

      setOrganizations(orgsWithCounts);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to search organizations",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const searchSwamis = async (orgId?: string | null) => {
    setLoading(true);
    try {
      // First get users with swamiji role
      const { data: swamiRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'swamiji');

      const swamiUserIds = swamiRoles?.map(r => r.user_id) || [];

      if (swamiUserIds.length === 0) {
        setSwamiData([]);
        setLoading(false);
        return;
      }

      // Get swamis using profiles.organization_id
      let query = supabase
        .from('profiles')
        .select(`
          id,
          user_id,
          full_name,
          bio,
          organization_id,
          organizations(
            id,
            name
          )
        `)
        .in('user_id', swamiUserIds)
        .not('organization_id', 'is', null);

      if (searchTerm) {
        query = query.ilike('full_name', `%${searchTerm}%`);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Transform the data
      let flattenedSwamis = (data || []).map(swami => ({
        id: swami.id,
        full_name: swami.full_name,
        bio: swami.bio,
        position: 'Member', // Default position
        organization_name: ((swami.organizations as unknown) as Record<string, unknown>)?.name as string || 'Unknown',
        organization_id: swami.organization_id || '',
        is_primary: true // Always primary since one org per swami
      }));

      // Filter by organization if selected
      if (orgId) {
        flattenedSwamis = flattenedSwamis.filter(s => s.organization_id === orgId);
      }

      setSwamiData(flattenedSwamis);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to search swamis",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'organizations') {
      searchOrganizations();
    } else {
      searchSwamis(selectedOrgId);
    }
  }, [activeTab, searchTerm, selectedOrgId]);

  const handleSearch = () => {
    if (activeTab === 'organizations') {
      searchOrganizations();
    } else {
      searchSwamis(selectedOrgId);
    }
  };

  const handleViewSwamis = (orgId: string) => {
    setSelectedOrgId(orgId);
    setActiveTab('swamis');
  };

  return (
    <Card className="shadow-gentle">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5 text-primary" />
          Find Organizations & Swamis
        </CardTitle>
        <CardDescription>
          Discover spiritual organizations and connect with revered swamis
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Search Input */}
        <div className="flex gap-2">
          <Input
            placeholder="Search organizations, locations, or swami names..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
          />
          <Button onClick={handleSearch} disabled={loading}>
            {loading ? 'Searching...' : 'Search'}
          </Button>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 items-center">
          <Button
            variant={activeTab === 'organizations' ? 'default' : 'outline'}
            onClick={() => {
              setActiveTab('organizations');
              setSelectedOrgId(null);
            }}
          >
            Organizations ({organizations.length})
          </Button>
          <Button
            variant={activeTab === 'swamis' ? 'default' : 'outline'}
            onClick={() => setActiveTab('swamis')}
          >
            Swamis ({swamis.length})
          </Button>
          {selectedOrgId && activeTab === 'swamis' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedOrgId(null)}
            >
              Clear Filter
            </Button>
          )}
        </div>

        {/* Organizations Results */}
        {activeTab === 'organizations' && (
          <div className="space-y-4">
            {organizations.map((org) => (
              <Card key={org.id} className="border border-primary/20 hover:shadow-gentle transition-sacred">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg text-primary">{org.name}</CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-1">
                        <MapPin className="h-4 w-4" />
                        {org.location}
                      </CardDescription>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        Founded {org.founded_year}
                      </div>
                      <div className="flex items-center gap-1 mt-1">
                        <Users className="h-4 w-4" />
                        {org.swami_count} Swamis
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">{org.description}</p>
                  <div className="flex justify-between items-center">
                    <Button variant="hero" size="sm" onClick={() => handleViewSwamis(org.id)}>
                      View Swamis
                    </Button>
                    {org.website && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={org.website} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4 mr-1" />
                          Website
                        </a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Swamis Results */}
        {activeTab === 'swamis' && (
          <div className="space-y-4">
            {swamis.map((swami, index) => (
              <Card key={`${swami.id}-${index}`} className="border border-primary/20 hover:shadow-gentle transition-sacred">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src="" />
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {swami.full_name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-lg">{swami.full_name}</h3>
                          <p className="text-sm text-primary font-medium">{swami.position}</p>
                          <p className="text-sm text-muted-foreground">{swami.organization_name}</p>
                        </div>
                        <div className="flex gap-2">
                          {swami.is_primary && (
                            <Badge variant="outline" className="border-primary text-primary">
                              Head Swami
                            </Badge>
                          )}
                        </div>
                      </div>
                      {swami.bio && (
                        <p className="text-sm text-muted-foreground mt-2">{swami.bio}</p>
                      )}
                      <div className="flex gap-2 mt-4">
                        <Button variant="hero" size="sm">
                          Connect
                        </Button>
                        <Button variant="outline" size="sm">
                          View Sessions
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Empty State */}
        {((activeTab === 'organizations' && organizations.length === 0) || 
          (activeTab === 'swamis' && swamis.length === 0)) && !loading && (
          <div className="text-center py-8 text-muted-foreground">
            <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No {activeTab} found matching your search.</p>
            <p className="text-sm">Try searching with different keywords.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default OrganizationSearch;