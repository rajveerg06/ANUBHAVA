import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/auth/AuthContext';
import { Navigate, useNavigate } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import logo from '@/assets/AnubhavaMandapa_Logo.svg';
import { PageBackButton } from '@/components/shared/PageBackButton';

const Auth = () => {
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    languagePreference: 'english',
    organizationId: 'none',
  });

  // Fetch organizations for the dropdown
  const { data: organizations } = useQuery({
    queryKey: ['organizations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('id, name')
        .eq('status', 'approved')
        .order('name');
      
      if (error) throw error;
      return data;
    },
  });


  if (loading) return (
    <div className="min-h-screen w-full bg-gradient-divine flex items-center justify-center">
      <div className="text-white text-lg">Loading...</div>
    </div>
  );
  if (user) {
    // Check if there's a redirect URL stored (from shared event link)
    const redirectUrl = sessionStorage.getItem('redirectAfterAuth');
    if (redirectUrl) {
      sessionStorage.removeItem('redirectAfterAuth');
      return <Navigate to={redirectUrl} replace />;
    }
    return <Navigate to="/" replace />;
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      console.log('Attempting sign in for:', formData.email);
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      console.log('Sign in result:', { user: data?.user?.id, error: error?.message });

      if (error) {
        console.error('Sign in error:', error);
        if (error.message.includes('Invalid login credentials')) {
          toast({
            title: "Sign in failed",
            description: "Please check your email and password",
            variant: "destructive",
          });
        } else if (error.message.includes('Email not confirmed')) {
          toast({
            title: "Email not verified",
            description: "Please verify your email before signing in. If the verification link is invalid, please sign up again.",
            variant: "destructive",
          });
        } else if (error.message.includes('Invalid token') || error.message.includes('signature is invalid')) {
          toast({
            title: "Verification link invalid",
            description: "The confirmation link has expired or is invalid. Please sign up again or contact support.",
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
        console.log('User authenticated, checking profile for user ID:', data.user.id);
        
        // Check if profile exists
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, organization_id')
          .eq('user_id', data.user.id)
          .single();

        console.log('Profile check result:', { profile: profile?.id, error: profileError?.message });

        if (profileError || !profile) {
          // For admin-created accounts, check if email is verified
          if (data.user.email_confirmed_at) {
            console.log('Email verified but no profile, signing out');
            // Sign out unverified users without profiles
            await supabase.auth.signOut();
            toast({
              title: "Account not verified",
              description: "Please verify your email to complete registration",
              variant: "destructive",
            });
          } else {
            console.log('Email not verified and no profile, signing out');
            // Allow login for verified users even without profiles (for regular signup)
            await supabase.auth.signOut();
            toast({
              title: "Account not verified",
              description: "Please verify your email to complete registration",
              variant: "destructive",
            });
          }
        } else {
          console.log('Profile found, login successful');
          // Profile exists - allow login
          toast({
            title: "Welcome back!",
            description: "You have successfully signed in",
          });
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

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const redirectUrl = 'https://anubhava.app/auth';
      
      const { error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: formData.fullName,
            role: 'seeker',
            language_preference: formData.languagePreference,
            organization_id: formData.organizationId === 'none' ? null : formData.organizationId,
          }
        }
      });

      if (error) {
        if (error.message.includes('User already registered')) {
          toast({
            title: "Account exists",
            description: "This email is already registered. Please sign in instead.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Error",
            description: error.message,
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Welcome to Anubhava Mantapa!",
          description: "Please check your email to verify your account",
        });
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
          <CardTitle className="text-2xl bg-gradient-sunrise bg-clip-text text-transparent">
            Welcome, Devotee
          </CardTitle>
          <CardDescription>
            Begin your spiritual journey with us
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>
            
            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" variant="hero" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Signing in...' : 'Sign In'}
                </Button>
              </form>
            </TabsContent>
            
            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-name">Full Name</Label>
                  <Input
                    id="signup-name"
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => handleInputChange('fullName', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    minLength={6}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="language">Preferred Language</Label>
                  <Select value={formData.languagePreference} onValueChange={(value) => handleInputChange('languagePreference', value)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-background z-50">
                      <SelectItem value="english">English</SelectItem>
                      <SelectItem value="kannada">ಕನ್ನಡ</SelectItem>
                      <SelectItem value="hindi">हिंदी</SelectItem>
                      <SelectItem value="sanskrit">संस्कृत</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="organization">Organization</Label>
                  <Select value={formData.organizationId} onValueChange={(value) => handleInputChange('organizationId', value)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="No Organization" />
                    </SelectTrigger>
                    <SelectContent className="bg-background z-50">
                      <SelectItem value="none">No Organization</SelectItem>
                      {organizations?.map((org) => (
                        <SelectItem key={org.id} value={org.id}>
                          {org.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" variant="hero" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Creating account...' : 'Create Account'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Auth;