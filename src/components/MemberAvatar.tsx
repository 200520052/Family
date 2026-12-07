import { useState } from 'react';
import { MonogramTone } from '../types/family';

interface MemberAvatarProps {
  name: string;
  avatarUrl?: string;
  tone: MonogramTone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const TONE_CLASSES: Record<MonogramTone, string> = {
  pine: 'bg-[#E6EFEA] text-[#164E3F] border-[#164E3F]/15',
  slate: 'bg-[#EAECEF] text-[#1F2937] border-[#1F2937]/12',
  amber: 'bg-[#F5EFE6] text-[#8A4B08] border-[#8A4B08]/15',
  plum: 'bg-[#F1EBF2] text-[#5B2E66] border-[#5B2E66]/15',
  ocean: 'bg-[#E7EEF4] text-[#1E4363] border-[#1E4363]/15',
};

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  sm: 'w-10 h-10 text-xs rounded-lg',
  md: 'w-14 h-14 text-sm rounded-xl',
  lg: 'w-20 h-20 text-lg rounded-xl',
  xl: 'w-24 h-24 text-xl rounded-2xl',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function MemberAvatar({
  name,
  avatarUrl,
  tone,
  size = 'md',
  className = '',
}: MemberAvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (avatarUrl && !imgError) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden bg-[#ECEFF2] border border-[#E5E7EB] ${SIZE_CLASSES[size]} ${className}`}
      >
        <img
          src={avatarUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover object-[50%_18%]"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={name}
      className={`shrink-0 flex items-center justify-center font-display font-semibold tracking-tight border select-none ${TONE_CLASSES[tone]} ${SIZE_CLASSES[size]} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
