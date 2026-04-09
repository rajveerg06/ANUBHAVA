import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/components/auth/AuthContext';
import { useInactivityLogout } from '@/hooks/useInactivityLogout';
import { supabase } from '@/integrations/supabase/client';
import PageHeader from '@/components/layout/PageHeader';
import DevoteeDashboard from '@/components/dashboard/DevoteeDashboard';
import SwamiDashboard from '@/components/dashboard/SwamiDashboard';
import { FacilitatorDashboard } from '@/components/dashboard/FacilitatorDashboard';
import { OrganizationAdminDashboard } from '@/components/dashboard/OrganizationAdminDashboard';

const Dashboard = () => {
  const { user, signOut } = useAuth();
  useInactivityLogout(); // Enable auto-logout on 15 minutes of inactivity
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [navigationHandler, setNavigationHandler] = useState<((view: string, data?: unknown) => void) | null>(null);
  const [logoClickKey, setLogoClickKey] = useState(0); // Force dashboard re-render on logo click
  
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

      if (profileError) throw profileError;

      // Fetch user role using the has_role function for each possible role
      let userRole = 'seeker'; // default
      try {
        // First try direct query to see if we can access user_roles
        const { data: directRoles, error: directError } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', user?.id);

        if (directRoles && directRoles.length > 0) {
          // Use the first role found, prioritizing swamiji and speaker
          const rolePriority = ['swamiji', 'speaker', 'organization_admin', 'facilitator', 'seeker'];
          for (const priorityRole of rolePriority) {
            if (directRoles.some(r => r.role === priorityRole)) {
              userRole = priorityRole;
              break;
            }
          }
        } else {
          // Fallback to has_role function
          const roles: ('facilitator' | 'organization_admin' | 'swamiji' | 'speaker' | 'seeker')[] = [
            'facilitator', 
            'organization_admin', 
            'swamiji', 
            'speaker', 
            'seeker'
          ];
          for (const role of roles) {
            const { data: hasRole, error } = await supabase.rpc('has_role', {
              _user_id: user?.id,
              _role: role
            });
            if (hasRole) {
              userRole = role;
              break;
            }
          }
        }
      } catch (error) {
        console.error('Error checking roles:', error);
        // Keep default role
      }

      setUserProfile({ ...profile, role: userRole });
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };
  
  if (loading) {
    return (
      <div className="min-h-screen w-full bg-background flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }
  
  if (!userProfile) {
    // Sign out user if no profile exists and redirect to auth
    signOut();
    return <Navigate to="/auth" replace />;
  }
  
  return (
    <div className="flex flex-col h-screen w-full bg-background">
      <PageHeader 
        onLogoClick={() => {
          console.log('🏠 Resetting dashboard view');
          setLogoClickKey(prev => prev + 1);
          // Scroll to top
          const main = document.querySelector('main');
          if (main) main.scrollTop = 0;
        }}
      />
      {/* Scrollable Main Content */}
      <main className="flex-1 overflow-y-auto w-full">
        <div className="max-w-7xl mx-auto px-6 py-8 pt-20 w-full">
          {(() => {
            if (userProfile?.role === 'facilitator') {
              return <FacilitatorDashboard key={logoClickKey} />;
            } else if (userProfile?.role === 'organization_admin') {
              return (
                <OrganizationAdminDashboard
                  key={logoClickKey}
                  onNavigateFromNotification={(view, data) => {
                    if (data?.setCurrentView && typeof data.setCurrentView === 'function') {
                      setNavigationHandler(() => (targetView: string) => {
                        if (targetView === 'questions' && typeof data.setCurrentView === 'function') 
                          data.setCurrentView('questions');
                        if (targetView === 'events' && typeof data.setCurrentView === 'function') 
                          data.setCurrentView('events');
                      });
                    }
                  }}
                />
              );
            } else if (userProfile?.role === 'swamiji' || userProfile?.role === 'speaker') {
              return (
                <SwamiDashboard
                  key={logoClickKey}
                  onNavigateFromNotification={(view, data) => {
                    if (data?.setCurrentView && typeof data.setCurrentView === 'function') {
                      setNavigationHandler(() => (targetView: string) => {
                        if (targetView === 'session-requests' && typeof data.setCurrentView === 'function') 
                          data.setCurrentView('session-requests');
                        if (targetView === 'questions' && typeof data.setCurrentView === 'function') 
                          data.setCurrentView('questions');
                      });
                    }
                  }}
                />
              );
            } else {
              return (
                <DevoteeDashboard
                  key={logoClickKey}
                  onNavigateFromNotification={(view, data) => {
                    if (data?.setCurrentView) {
                      setNavigationHandler(() => (targetView: string) => {
                        if (typeof data.setCurrentView === 'function') {
                          if (targetView === 'session-requests') data.setCurrentView('my-requests');
                          if (targetView === 'events') data.setCurrentView('events');
                          if (targetView === 'questions') data.setCurrentView('my-questions');
                        }
                      });
                    }
                  }}
                />
              );
            }
          })()}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
