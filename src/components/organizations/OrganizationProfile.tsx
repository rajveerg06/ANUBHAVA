import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Building2, Mail, Phone, Globe, MapPin, Calendar } from 'lucide-react';

interface OrganizationProfileProps {
  organizationId: string;
}

// Typed form data shape
interface OrganizationFormData {
  name?: string;
  description?: string | null;
  location?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  website?: string | null;
  founded_year?: number | string | null;
  image_url?: string | null;
}

export function OrganizationProfile({ organizationId }: OrganizationProfileProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<OrganizationFormData | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch organization data
  const { data: organization, isLoading } = useQuery({
    queryKey: ['organization-profile', organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', organizationId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!organizationId
  });

  // Update organization mutation
  const updateOrgMutation = useMutation({
    mutationFn: async (updates: any) => {
      const { error } = await supabase
        .from('organizations')
        .update(updates)
        .eq('id', organizationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-profile', organizationId] });
      toast({ title: 'Organization updated successfully' });
      setIsEditing(false);
    },
    onError: (error: any) => {
      toast({ 
        title: 'Error updating organization', 
        description: error.message, 
        variant: 'destructive' 
      });
    }
  });

  const handleEdit = () => {
    setFormData(organization);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData(null);
    setIsEditing(false);
  };

  const handleSave = () => {
    if (!formData) return;
    updateOrgMutation.mutate({
      name: formData.name,
      description: formData.description,
      location: formData.location,
      contact_email: formData.contact_email,
      contact_phone: formData.contact_phone,
      website: formData.website,
      founded_year: formData.founded_year ? parseInt(String(formData.founded_year)) : null,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!organization) {
    return (
      <Card>
        <CardContent className="p-8">
          <p className="text-center text-muted-foreground">Organization not found</p>
        </CardContent>
      </Card>
    );
  }

  const editData = isEditing ? formData : organization;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" />
              Organization Profile
            </CardTitle>
            <CardDescription>
              Manage your organization's information
            </CardDescription>
          </div>
          {!isEditing ? (
            <Button onClick={handleEdit}>Edit Profile</Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleCancel}>Cancel</Button>
              <Button onClick={handleSave} disabled={updateOrgMutation.isPending}>
                {updateOrgMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Organization Name */}
        <div className="space-y-2">
          <Label htmlFor="name">Organization Name</Label>
          {isEditing ? (
            <Input
              id="name"
              value={editData?.name || ''}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          ) : (
            <p className="text-lg font-semibold">{organization.name}</p>
          )}
        </div>

        {/* Description */}
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          {isEditing ? (
            <Textarea
              id="description"
              value={editData?.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={4}
            />
          ) : (
            <p className="text-muted-foreground">{organization.description || 'No description provided'}</p>
          )}
        </div>

        {/* Contact Information */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="contact_email" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Contact Email
            </Label>
            {isEditing ? (
              <Input
                id="contact_email"
                type="email"
                value={editData?.contact_email || ''}
                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
              />
            ) : (
              <p className="text-muted-foreground">{organization.contact_email || 'Not provided'}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="contact_phone" className="flex items-center gap-2">
              <Phone className="h-4 w-4" />
              Contact Phone
            </Label>
            {isEditing ? (
              <Input
                id="contact_phone"
                value={editData?.contact_phone || ''}
                onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
              />
            ) : (
              <p className="text-muted-foreground">{organization.contact_phone || 'Not provided'}</p>
            )}
          </div>
        </div>

        {/* Location & Website */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label htmlFor="location" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Location
            </Label>
            {isEditing ? (
              <Input
                id="location"
                value={editData?.location || ''}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            ) : (
              <p className="text-muted-foreground">{organization.location || 'Not provided'}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="website" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Website
            </Label>
            {isEditing ? (
              <Input
                id="website"
                type="url"
                value={editData?.website || ''}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              />
            ) : (
              organization.website ? (
                <a 
                  href={organization.website} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {organization.website}
                </a>
              ) : (
                <p className="text-muted-foreground">Not provided</p>
              )
            )}
          </div>
        </div>

        {/* Founded Year */}
        <div className="space-y-2">
          <Label htmlFor="founded_year" className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Founded Year
          </Label>
          {isEditing ? (
            <Input
              id="founded_year"
              type="number"
              value={editData?.founded_year || ''}
              onChange={(e) => setFormData({ ...formData, founded_year: e.target.value })}
              min="1800"
              max={new Date().getFullYear()}
            />
          ) : (
            <p className="text-muted-foreground">{organization.founded_year || 'Not provided'}</p>
          )}
        </div>

        {/* Image URL - Optional */}
        {isEditing && (
          <div className="space-y-2">
            <Label htmlFor="image_url">Organization Image URL</Label>
            <Input
              id="image_url"
              type="url"
              value={editData?.image_url || ''}
              onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
              placeholder="https://example.com/image.jpg"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
