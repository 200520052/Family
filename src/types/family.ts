export type MonogramTone = 'pine' | 'slate' | 'amber' | 'plum' | 'ocean';

export type PhotoAlbum = 'Gatherings' | 'Outdoors' | 'Home Life' | 'Portraits';

export interface FamilyMember {
  id: string;
  name: string;
  role: string;
  generation: 1 | 2 | 3 | 4;
  birthDate: string; // YYYY-MM-DD
  location: string;
  bio: string;
  favoriteMemory: string;
  education?: string;
  graduationTitle?: string;
  graduationDate?: string;
  avatarUrl?: string;
  monogramTone: MonogramTone;
  spouseId?: string;
  parentIds: string[];
}

export interface FamilyPhoto {
  id: string;
  title: string;
  caption: string;
  dateTaken: string; // YYYY-MM-DD
  location: string;
  album: PhotoAlbum;
  imageUrl: string;
  memberIds: string[];
}

export interface FamilyInvite {
  id: string;
  email: string;
  invitedByUid: string;
  status: 'pending' | 'accepted';
}

export interface FamilyAccessRecord {
  uid: string;
  displayName: string;
  role: 'owner' | 'member';
}

export interface FamilyArchive {
  familyName: string;
  tagline: string;
  heroPhotoUrl: string;
  members: FamilyMember[];
  photos: FamilyPhoto[];
  acknowledgedBirthdayKeys: string[];
}
