import { FamilyArchive } from '../types/family';

export const HERO_REUNION_IMAGE = '/src/assets/images/hero_family_reunion_1796634365592.jpg';

export const DAVID_AVATAR =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_12.36.51_PM_94a7bcc4.jpeg';
export const VIOLET_AVATAR =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_12.36.51_PM__1__68a9e1f4.jpeg';
export const WENDY_AVATAR =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_12.36.54_PM_7ea45d00.jpeg';
export const EUGENE_AVATAR =
  '/assets/aistudio/WhatsApp_Image_2026-12-07_at_12.36.49_PM__3__e8c06c92.jpeg';

export const SEED_FAMILY_ARCHIVE: FamilyArchive = {
  familyName: 'Isambe Family',
  tagline: 'Celebrating our family roots, shared stories, and upcoming milestones together.',
  heroPhotoUrl: HERO_REUNION_IMAGE,
  acknowledgedBirthdayKeys: [],
  members: [
    {
      id: 'david',
      name: 'David Isambe Isigi',
      role: 'Father',
      generation: 1,
      birthDate: '1964-11-16',
      location: 'Family Home',
      bio: 'Patriarch of the Isambe family, guiding light, and pillar of strength across every season.',
      favoriteMemory: 'Gathering everyone around the table for long conversations and laughter.',
      avatarUrl: DAVID_AVATAR,
      monogramTone: 'pine',
      spouseId: 'violet',
      parentIds: [],
    },
    {
      id: 'violet',
      name: 'Violet Imali',
      role: 'Mother',
      generation: 1,
      birthDate: '1974-09-13',
      location: 'Family Home',
      bio: 'Heart of the home, bringing warmth, care, and cherished family traditions to every occasion.',
      favoriteMemory: 'Preparing family meals and celebrating milestones together.',
      avatarUrl: VIOLET_AVATAR,
      monogramTone: 'plum',
      spouseId: 'david',
      parentIds: [],
    },
    {
      id: 'wendy',
      name: 'Wendy Ingasiani Isambe',
      role: 'Daughter',
      generation: 2,
      birthDate: '1997-11-04',
      location: 'Family Home',
      bio: 'Elder sibling in the Isambe household, bringing creativity, kindness, and steady support. Graduated in 2018 with a Diploma in Business and IT.',
      favoriteMemory: 'Sharing family celebrations and weekend outings together.',
      education: 'Diploma in Business and IT · Graduated 2018',
      avatarUrl: WENDY_AVATAR,
      monogramTone: 'amber',
      parentIds: ['david', 'violet'],
    },
    {
      id: 'eugene',
      name: 'Eugene Isigi Isambe',
      role: 'Son',
      generation: 2,
      birthDate: '2005-05-16',
      location: 'Family Home',
      bio: 'Younger sibling in the Isambe family, bringing energy, curiosity, and humor to every gathering. Currently pursuing a Diploma in ICT (graduating December 2027).',
      favoriteMemory: 'Birthday dinners and unforgettable family trips.',
      education: 'Diploma in ICT · Class of December 2027',
      graduationTitle: 'Diploma in ICT Graduation',
      graduationDate: '2027-12-01',
      avatarUrl: EUGENE_AVATAR,
      monogramTone: 'ocean',
      parentIds: ['david', 'violet'],
    },
  ],
  photos: [],
  milestones: [
    {
      id: 'ms-wendy-2018',
      title: 'Wendy Graduated with Diploma in Business and IT',
      date: '2018-11-01',
      category: 'Graduation',
      description:
        'Wendy Ingasiani Isambe completed her Diploma in Business and IT — a proud milestone for the Isambe household.',
      memberIds: ['wendy'],
    },
    {
      id: 'ms-david-retire-2024',
      title: 'David Isambe Retired (November 2024)',
      date: '2024-11-01',
      category: 'Achievement',
      description:
        'David Isambe Isigi retired in November 2024 after years of dedication and service—celebrating a well-earned new chapter with the family.',
      memberIds: ['david'],
    },
    {
      id: 'ms-eugene-ict',
      title: 'Eugene Began Diploma in ICT Studies',
      date: '2025-01-15',
      category: 'Graduation',
      description:
        'Eugene Isigi Isambe started his Diploma in Information and Communication Technology, working toward graduation in December 2027.',
      memberIds: ['eugene'],
    },
    {
      id: 'ms-archive-2026',
      title: 'Isambe Family Archive Launched',
      date: '2026-12-07',
      category: 'Family',
      description:
        'Brought together our family tree, portraits, upcoming birthdays, and shared celebrations in one quiet place.',
      memberIds: ['david', 'violet', 'wendy', 'eugene'],
    },
  ],
  guestbook: [],
};
