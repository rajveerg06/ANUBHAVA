import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { User, Mail, Phone, Globe, Building } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';

// Profile form data type
interface ProfileFormData {
  full_name?: string;
  email?: string;
  mobile_number?: string | null;
  language_preference?: string | null;
  bio?: string | null;
  matta_affiliation?: string | null;
}

export function UserProfile() {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<ProfileFormData | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch user profile
  const { data: profile, isLoading } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          *,
          organization:organizations(name)
        `)
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!user
  });

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (updates: any) => {
      if (!user) throw new Error('No user found');
      
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('user_id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-profile', user?.id] });
      toast({ title: 'Profile updated successfully' });
      setIsEditing(false);
    },
    onError: (error: any) => {
      toast({ 
        title: 'Error updating profile', 
        description: error.message, 
        variant: 'destructive' 
      });
    }
  });

  const handleEdit = () => {
    setFormData(profile);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setFormData(null);
    setIsEditing(false);
  };

  const handleSave = () => {
    if (!formData) return;
    updateProfileMutation.mutate({
      full_name: formData.full_name,
      mobile_number: formData.mobile_number,
      language_preference: formData.language_preference,
      bio: formData.bio,
      matta_affiliation: formData.matta_affiliation,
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

  if (!profile) {
    return (
      <Card>
        <CardContent className="p-8">
          <p className="text-center text-muted-foreground">Profile not found</p>
        </CardContent>
      </Card>
    );
  }

  const editData = isEditing ? formData : profile;

  return (
    <Card className="w-full border-0 shadow-md">
      <CardHeader className="w-full bg-gradient-to-r from-orange-50 to-amber-50 border-b">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <CardTitle className="flex items-center gap-3 text-2xl">
              <div className="p-2 bg-orange-100 rounded-lg">
                <User className="h-6 w-6 text-orange-600" />
              </div>
              My Profile
            </CardTitle>
            <CardDescription className="mt-2 text-base">
              Manage your personal information
            </CardDescription>
          </div>
          {!isEditing ? (
            <Button onClick={handleEdit} variant="sacred" className="ml-4">
              Edit Profile
            </Button>
          ) : (
            <div className="flex gap-2 ml-4">
              <Button variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
              <Button variant="sacred" onClick={handleSave} disabled={updateProfileMutation.isPending}>
                {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="w-full pt-8">
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Full Name */}
          <div className="space-y-3">
            <Label htmlFor="full_name" className="text-sm font-semibold text-gray-700">
              Full Name
            </Label>
            {isEditing ? (
              <Input
                id="full_name"
                value={editData?.full_name || ''}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                className="h-10 border-gray-300"
              />
            ) : (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-base font-semibold text-gray-900">{profile.full_name}</p>
              </div>
            )}
          </div>

          {/* Organization */}
          {profile.organization && (
            <div className="space-y-3">
              <Label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                <Building className="h-4 w-4 text-orange-600" />
                Organization
              </Label>
              <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                <p className="text-base font-semibold text-orange-900">{profile.organization.name}</p>
              </div>
            </div>
          )}

          {/* Email - Read Only (Login ID) */}
          <div className="space-y-3">
            <Label htmlFor="email" className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Mail className="h-4 w-4 text-orange-600" />
              Email (Login ID)
            </Label>
            {isEditing ? (
              <Input
                id="email"
                type="email"
                value={profile.email}
                disabled
                className="h-10 border-gray-300 bg-gray-100 text-gray-500 cursor-not-allowed opacity-60"
              />
            ) : (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-base text-gray-700">{profile.email}</p>
              </div>
            )}
          </div>

          {/* Mobile Number */}
          <div className="space-y-3">
            <Label htmlFor="mobile_number" className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Phone className="h-4 w-4 text-orange-600" />
              Mobile Number
            </Label>
            {isEditing ? (
              <Input
                id="mobile_number"
                value={editData?.mobile_number || ''}
                onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                placeholder="+1234567890"
                className="h-10 border-gray-300"
              />
            ) : (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-base text-gray-700">{profile.mobile_number || 'Not provided'}</p>
              </div>
            )}
          </div>

          {/* Language Preference */}
          <div className="space-y-3">
            <Label htmlFor="language_preference" className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Globe className="h-4 w-4 text-orange-600" />
              Language Preference
            </Label>
            {isEditing ? (
              <Select
                value={editData?.language_preference || 'english'}
                onValueChange={(value) => setFormData({ ...formData, language_preference: value })}
              >
                <SelectTrigger className="h-10 border-gray-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="english">English</SelectItem>
                  <SelectItem value="hindi">Hindi</SelectItem>
                  <SelectItem value="kannada">Kannada</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-base text-gray-700 capitalize">{profile.language_preference}</p>
              </div>
            )}
          </div>

          {/* Matha Affiliation */}
          <div className="space-y-3">
            <Label htmlFor="matta_affiliation" className="text-sm font-semibold text-gray-700">
              Matha Affiliation
            </Label>
            {isEditing ? (
              <Input
                id="matta_affiliation"
                value={editData?.matta_affiliation || ''}
                onChange={(e) => setFormData({ ...formData, matta_affiliation: e.target.value })}
                placeholder="Your matha affiliation"
                className="h-10 border-gray-300"
              />
            ) : (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-base text-gray-700">{profile.matta_affiliation || 'Not provided'}</p>
              </div>
            )}
          </div>

          {/* Bio - Full Width */}
          <div className="space-y-3 md:col-span-2">
            <Label htmlFor="bio" className="text-sm font-semibold text-gray-700">
              Bio
            </Label>
            {isEditing ? (
              <Textarea
                id="bio"
                value={editData?.bio || ''}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                rows={4}
                placeholder="Tell us about yourself..."
                className="border-gray-300 resize-none"
              />
            ) : (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 min-h-[100px]">
                <p className="text-base text-gray-700">{profile.bio || 'No bio provided'}</p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
