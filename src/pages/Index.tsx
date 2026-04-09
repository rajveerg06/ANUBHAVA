import React from 'react';
import { useAuth } from '@/components/auth/AuthContext';
import LandingPage from './LandingPage';
import Dashboard from './Dashboard';

const Index = () => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen w-full bg-background flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }
  
  return user ? <Dashboard /> : <LandingPage />;
};

export default Index;
