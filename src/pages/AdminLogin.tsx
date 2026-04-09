import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { Navigate, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import logo from '@/assets/AnubhavaMandapa_Logo.svg';
import { PageBackButton } from '@/components/shared/PageBackButton';

const AdminLogin = () => {
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  if (loading) return (
    <div className="min-h-screen w-full bg-gradient-divine flex items-center justify-center">
      <div className="text-white text-lg">Loading...</div>
    </div>
  );
  if (user) return <Navigate to="/" replace />;

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          toast({
            title: "Sign in failed",
            description: "Please check your email and password",
            variant: "destructive",
          });
        } else if (error.message.includes('Email not confirmed')) {
          toast({
            title: "Email not verified",
            description: "Please verify your email before signing in. If the verification link is invalid, please contact the platform administrator.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Error",
            description: error.message,
            variant: "destructive",
          });
        }
      } else if (data.user) {
        // Check if profile exists
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('user_id', data.user.id)
          .single();

        if (profileError || !profile) {
          // Sign out the user immediately
          await supabase.auth.signOut();
          toast({
            title: "Account not verified",
            description: "Please contact the platform administrator",
            variant: "destructive",
          });
        } else {
          // Check if user has admin role (swamiji, organization_admin, or facilitator)
          const { data: roles } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', data.user.id);

          const hasAdminRole = roles?.some(r => 
            r.role === 'swamiji' || 
            r.role === 'organization_admin' || 
            r.role === 'facilitator'
          );

          if (!hasAdminRole) {
            await supabase.auth.signOut();
            toast({
              title: "Access Denied",
              description: "This login is for administrators only. Please use the devotee login page.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Welcome back!",
              description: "You have successfully signed in",
            });
          }
        }
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-divine flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <PageBackButton label="Back to Home" onClick={() => window.location.href = '/'} variant="ghost" />
        <Card className="shadow-divine">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <button
              onClick={() => navigate('/')}
              className="hover:opacity-80 transition-opacity cursor-pointer focus:outline-none"
              aria-label="Go to home"
            >
              <img src={logo} alt="Anubhava Mantapa" className="h-24 w-auto" />
            </button>
          </div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <Shield className="h-6 w-6 text-primary" />
            <CardTitle className="text-2xl bg-gradient-sunrise bg-clip-text text-transparent">
              Administrator Login
            </CardTitle>
          </div>
          <CardDescription>
            For Swamijis, Organization Admins, and Platform Administrators only
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignIn} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                type="password"
                value={formData.password}
                onChange={(e) => handleInputChange('password', e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <Button type="submit" variant="hero" className="w-full" disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
          
          <div className="mt-6 p-4 bg-muted/50 rounded-lg border border-border">
            <p className="text-sm text-muted-foreground text-center">
              <Shield className="inline h-4 w-4 mr-1" />
              Admin access only. Contact the platform administrator if you need access.
            </p>
          </div>
        </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminLogin;
