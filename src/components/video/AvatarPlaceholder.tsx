import React from 'react';

interface AvatarPlaceholderProps {
  name?: string;
  className?: string;
  size?: 'small' | 'medium' | 'large'; // small: 60px, medium: 100px, large: 160px
  isSpeaking?: boolean; // Whether the participant is actively speaking
}

export function AvatarPlaceholder({ name = '', className = '', size = 'large', isSpeaking = false }: AvatarPlaceholderProps) {
  // Get the first letter of the name
  const initial = name.charAt(0).toUpperCase();
  
  console.log('[AvatarPlaceholder] ===== RENDERING AVATAR =====');
  console.log('[AvatarPlaceholder] Name received:', name);
  console.log('[AvatarPlaceholder] Size:', size);
  console.log('[AvatarPlaceholder] Is speaking:', isSpeaking);
  
  // Size configurations
  const sizeConfig = {
    small: {
      circleWidth: 'w-16 h-16',
      circlePx: '64px',
      textSize: 'text-2xl',
      nameSize: 'text-xs',
      gap: 'gap-1',
      namePadding: 'px-2',
    },
    medium: {
      circleWidth: 'w-24 h-24',
      circlePx: '96px',
      textSize: 'text-4xl',
      nameSize: 'text-sm',
      gap: 'gap-2',
      namePadding: 'px-3',
    },
    large: {
      circleWidth: 'w-40 h-40',
      circlePx: '160px',
      textSize: 'text-6xl',
      nameSize: 'text-lg',
      gap: 'gap-4',
      namePadding: 'px-4',
    },
  };

  const config = sizeConfig[size];
  
  // Generate a consistent color based on the name
  const getColorFromName = (str: string): string => {
    const colors = [
      'bg-blue-500',
      'bg-purple-500',
      'bg-pink-500',
      'bg-red-500',
      'bg-orange-500',
      'bg-yellow-500',
      'bg-green-500',
      'bg-teal-500',
      'bg-indigo-500',
      'bg-cyan-500',
    ];
    
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    
    return colors[Math.abs(hash) % colors.length];
  };

  const bgColor = getColorFromName(name);

  // Add keyframes for speaking animation
  const styles = `
    @keyframes pulse-glow {
      0%, 100% {
        box-shadow: 0 0 20px rgba(255, 215, 0, 0.8), inset 0 0 20px rgba(255, 255, 255, 0.2);
      }
      50% {
        box-shadow: 0 0 30px rgba(255, 215, 0, 1), inset 0 0 30px rgba(255, 255, 255, 0.3);
      }
    }
  `;

  return (
    <>
      <style>{styles}</style>
    <div
      className={`absolute inset-0 flex items-center justify-center pointer-events-none ${className}`}
      style={{
        backgroundColor: '#1a1a1a',
        zIndex: 10,
      }}
    >
      <div className={`flex flex-col items-center justify-center ${config.gap}`}>
        <div
          className={`${config.circleWidth} rounded-full flex items-center justify-center text-white ${config.textSize} font-bold transition-all duration-300`}
          style={{
            backgroundColor: getColorFromName(name),
            border: isSpeaking ? `4px solid #FFD700` : `2px solid rgba(255, 255, 255, 0.2)`,
            boxShadow: isSpeaking ? `0 0 20px rgba(255, 215, 0, 0.8), inset 0 0 20px rgba(255, 255, 255, 0.2)` : 'none',
            animation: isSpeaking ? 'pulse-glow 1.5s ease-in-out infinite' : 'none',
          }}
        >
          {initial}
        </div>
        {size !== 'small' && (
          <div className={`text-white ${config.nameSize} font-medium text-center ${config.namePadding} truncate max-w-xs`}>
            {name}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
