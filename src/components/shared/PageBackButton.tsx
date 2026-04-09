import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface PageBackButtonProps {
  label?: string;
  onClick?: () => void;
  variant?: 'outline' | 'ghost' | 'default';
}

export function PageBackButton({ 
  label = 'Back to Dashboard', 
  onClick,
  variant = 'outline'
}: PageBackButtonProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      navigate('/');
    }
  };

  return (
    <Button 
      variant={variant}
      onClick={handleClick}
    >
      <ArrowLeft className="h-4 w-4 mr-2" />
      {label}
    </Button>
  );
}
