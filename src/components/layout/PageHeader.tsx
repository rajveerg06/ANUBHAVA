import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { useAuth } from '@/components/auth/AuthContext';
import { ProfileHoverCard } from '@/components/shared/ProfileHoverCard';
import logo from '@/assets/AnubhavaMandapa_Logo.svg';

interface PageHeaderProps {
  onNavigate?: (view: string, data?: any) => void;
  onLogoClick?: () => void;
}

export default function PageHeader({ onNavigate, onLogoClick }: PageHeaderProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogoClick = () => {
    console.log('✅ Logo clicked');
    
    // If we have a custom handler (from dashboard), use it
    if (onLogoClick) {
      console.log('🔄 Using dashboard view callback');
      onLogoClick();
    } else {
      // Otherwise navigate to home (for standalone pages like /community)
      console.log('🔄 Navigating to home');
      navigate('/', { replace: true });
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-card border-b shadow-gentle">
      <div className="h-16 flex items-center w-full">
        <div className="max-w-7xl mx-auto px-6 py-3 w-full flex justify-between items-center">
          {/* Logo Button - Using actual button element */}
          <button
            type="button"
            onClick={handleLogoClick}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer bg-transparent border-none p-0"
            aria-label="Navigate to dashboard"
          >
            <img src={logo} alt="Anubhava Mantapa" className="h-12 w-auto" />
            <h1 className="text-2xl font-bold bg-gradient-sunrise bg-clip-text text-transparent">
              Anubhava Mantapa
            </h1>
          </button>

          <div className="flex items-center gap-4">
            <NotificationCenter onNavigate={onNavigate} />
            <ProfileHoverCard showName={true} />
          </div>
        </div>
      </div>
    </header>
  );
}
