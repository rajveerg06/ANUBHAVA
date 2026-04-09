import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { LogOut } from 'lucide-react';
import { getRoleDisplayName } from '@/lib/constants/roleDisplayNames';

interface ProfileHoverCardProps {
  className?: string;
  showName?: boolean;
}

// Typed profile shape matching DB schema
interface UserProfileData {
  user_id: string;
  full_name: string;
  email: string;
  bio?: string | null;
  created_at?: string;
  id?: string;
  language_preference?: string | null;
  matta_affiliation?: string | null;
  mobile_number?: string | null;
  organization_id?: string | null;
  updated_at?: string;
  avatar_url?: string | null;
  role?: string;
}

export function ProfileHoverCard({ className = '', showName = true }: ProfileHoverCardProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);

  useEffect(() => {
    if (user) {
      fetchUserProfile();
    }
  }, [user]);

  const fetchUserProfile = async () => {
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      let profileData = profile;
      
      // If profile doesn't exist, create a basic one
      if (profileError && profileError.code === 'PGRST116') {
        console.log('Profile not found, creating basic profile for user:', user?.id);
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert([{
            user_id: user?.id,
            full_name: user?.email?.split('@')[0] || 'User',
            email: user?.email || '',
          }])
          .select()
          .single();
          
        if (createError) {
          console.error('Error creating profile:', createError);
          // Still try to continue with basic info
          profileData = {
            user_id: user?.id || '',
            full_name: user?.email?.split('@')[0] || 'User',
            email: user?.email || '',
            bio: null,
            created_at: new Date().toISOString(),
            id: '',
            language_preference: 'english',
            matta_affiliation: null,
            mobile_number: null,
            organization_id: null,
            updated_at: new Date().toISOString(),
          };
        } else {
          profileData = newProfile;
        }
      } else if (profileError) {
        throw profileError;
      }

      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user?.id)
        .single();

      let userRole = 'seeker'; // default role
      if (roleError && roleError.code === 'PGRST116') {
        // If no role in user_roles table, try direct query for all roles
        const { data: directRoles, error: directError } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user?.id);

        if (directRoles && directRoles.length > 0) {
          // Use the first role found, prioritizing swamiji
          const rolePriority = ['swamiji', 'organization_admin', 'facilitator', 'seeker'];
          for (const priorityRole of rolePriority) {
            if (directRoles.some(r => r.role === priorityRole)) {
              userRole = priorityRole;
              break;
            }
          }
        } else {
          // Fallback to has_role function
          const roles: ('facilitator' | 'organization_admin' | 'swamiji' | 'seeker')[] = ['facilitator', 'organization_admin', 'swamiji', 'seeker'];
          for (const role of roles) {
            const { data: hasRole, error: hasRoleError } = await supabase.rpc('has_role', {
              _user_id: user?.id,
              _role: role
            });
            if (hasRole && !hasRoleError) {
              userRole = role;
              break;
            }
          }
        }
      } else if (roleError) {
        throw roleError;
      } else {
        userRole = roleData.role;
      }

      setUserProfile({ ...profileData, role: userRole });
    } catch (error) {
      console.error('Error fetching profile:', error);
      // Set a fallback profile to ensure the button shows
      const metadataRole = user?.user_metadata?.role || 'seeker';
      setUserProfile({
        user_id: user?.id,
        full_name: user?.email?.split('@')[0] || 'User',
        email: user?.email || '',
        role: metadataRole
      });
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/auth');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  if (!user) return null;

  // Show loading state while fetching profile
  if (!userProfile) {
    return (
      <button
        onClick={() => navigate('/profile')}
        className={`flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent/65 transition-colors ${className}`}
      >
        <Avatar className="h-10 w-10 border-2 border-primary/20">
          <AvatarFallback className="bg-gradient-sunrise text-white font-semibold text-sm">
            U
          </AvatarFallback>
        </Avatar>
        {showName && (
          <span className="text-sm font-medium text-foreground hidden sm:block">
            Loading...
          </span>
        )}
      </button>
    );
  }

  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <button
          onClick={() => navigate('/profile')}
          className={`flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent/65 transition-colors ${className}`}
        >
          <Avatar className="h-10 w-10 border-2 border-primary/20">
            <AvatarImage src={userProfile?.avatar_url || undefined} alt={userProfile?.full_name || 'User'} />
            <AvatarFallback className="bg-gradient-sunrise text-white font-semibold text-sm">
              {userProfile?.full_name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          {showName && (
            <span className="text-sm font-medium text-foreground hidden sm:block">
              {userProfile?.full_name}
            </span>
          )}
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80" align="end">
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 border-2 border-primary/20">
              <AvatarImage src={userProfile?.avatar_url || undefined} alt={userProfile?.full_name || 'User'} />
              <AvatarFallback className="bg-gradient-sunrise text-white font-bold text-xl">
                {userProfile?.full_name?.charAt(0) || 'U'}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-1">
              <h4 className="text-base font-semibold text-foreground">
                {userProfile?.full_name}
              </h4>
              <Badge variant="secondary" className="text-xs">
                {getRoleDisplayName(userProfile?.role || 'seeker')}
              </Badge>
            </div>
          </div>
          <div className="space-y-2 pt-2 border-t">
            <div className="text-sm">
              <span className="text-muted-foreground">Email:</span>
              <p className="font-medium text-foreground">{userProfile?.email}</p>
            </div>
            {userProfile?.mobile_number && (
              <div className="text-sm">
                <span className="text-muted-foreground">Phone:</span>
                <p className="font-medium text-foreground">{userProfile?.mobile_number}</p>
              </div>
            )}
            {userProfile?.matta_affiliation && (
              <div className="text-sm">
                <span className="text-muted-foreground">Matta:</span>
                <p className="font-medium text-foreground">{userProfile?.matta_affiliation}</p>
              </div>
            )}
          </div>
          <div className="pt-2 border-t flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="flex-1"
              onClick={() => navigate('/profile')}
            >
              View Profile
            </Button>
            <Button 
              variant="destructive" 
              size="sm" 
              className="flex-1"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
