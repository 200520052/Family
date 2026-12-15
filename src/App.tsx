/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { Cloud, LogIn, Menu, UserPlus, X } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { SEED_FAMILY_ARCHIVE } from './data/seedFamily';
import {
  FamilyAccessRecord,
  FamilyArchive,
  FamilyInvite,
  FamilyMember,
  FamilyMilestone,
  FamilyPhoto,
  GuestbookEntry,
} from './types/family';
import { getUpcomingBirthdays, getUpcomingGraduations } from './utils/birthday';
import {
  acknowledgeCloudBirthday,
  createFamilyInvite,
  createPersonalCloudFamily,
  deleteCloudGuestbookEntry,
  deleteCloudMember,
  deleteCloudMilestone,
  deleteCloudPhoto,
  removeFamilyAccess,
  resolveOrBootstrapUserFamily,
  restoreCloudBirthdays,
  revokeFamilyInvite,
  saveCloudGuestbookEntry,
  saveCloudMember,
  saveCloudMilestone,
  saveCloudPhoto,
  updateCloudFamilyHeader,
} from './services/familyCloud';
import { CelebrationBalloons } from './components/CelebrationBalloons';
import { BirthdayNotificationsSection } from './components/BirthdayNotificationsSection';
import { FamilyTreeSection } from './components/FamilyTreeSection';
import { MembersDirectorySection } from './components/MembersDirectorySection';
import { PhotoGallerySection } from './components/PhotoGallerySection';
import { TimelineGuestbookSection } from './components/TimelineGuestbookSection';
import { MemberDetailModal } from './components/MemberDetailModal';
import { MemberFormModal } from './components/MemberFormModal';
import { ArchiveSettingsModal } from './components/ArchiveSettingsModal';
import { CloudSyncModal } from './components/CloudSyncModal';

const STORAGE_KEY = 'isambe_family_archive_v5';
const LEGACY_STORAGE_KEY = 'isambe_family_archive_v4';

function loadInitialArchive(): FamilyArchive {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FamilyArchive;
      if (Array.isArray(parsed.members) && Array.isArray(parsed.photos)) {
        let milestones = Array.isArray(parsed.milestones)
          ? parsed.milestones
          : (SEED_FAMILY_ARCHIVE.milestones ?? []);
        if (!localStorage.getItem('isambe_local_timeline_v2')) {
          const existingIds = new Set(milestones.map((m) => m.id));
          const missing = (SEED_FAMILY_ARCHIVE.milestones ?? []).filter(
            (m) => !existingIds.has(m.id),
          );
          if (missing.length > 0) {
            milestones = [...milestones, ...missing];
          }
          localStorage.setItem('isambe_local_timeline_v2', '1');
        }
        return {
          ...parsed,
          milestones,
          guestbook: Array.isArray(parsed.guestbook) ? parsed.guestbook : [],
        };
      }
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as FamilyArchive;
      if (Array.isArray(parsed.members) && Array.isArray(parsed.photos)) {
        const seedMap = new Map(SEED_FAMILY_ARCHIVE.members.map((m) => [m.id, m]));
        return {
          ...parsed,
          members: parsed.members.map((m) => {
            const seed = seedMap.get(m.id);
            if (!seed) return m;
            return {
              ...m,
              education: m.education || seed.education,
              graduationTitle: m.graduationTitle || seed.graduationTitle,
              graduationDate: m.graduationDate || seed.graduationDate,
            };
          }),
        };
      }
    }
  } catch {
    // Fallback to seed archive
  }
  return SEED_FAMILY_ARCHIVE;
}

export default function App() {
  const [localArchive, setLocalArchive] = useState<FamilyArchive>(loadInitialArchive);
  const [cloudArchive, setCloudArchive] = useState<FamilyArchive | null>(null);

  // Firebase Auth & Cloud Sync State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeFamilyId, setActiveFamilyId] = useState<string | null>(null);
  const [needsInvite, setNeedsInvite] = useState(false);
  const [familyOwnerUid, setFamilyOwnerUid] = useState<string | null>(null);
  const [accessList, setAccessList] = useState<FamilyAccessRecord[]>([]);
  const [invites, setInvites] = useState<FamilyInvite[]>([]);
  const [authError, setAuthError] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);

  const [selectedTreeMemberId, setSelectedTreeMemberId] = useState<string | null>(
    () => loadInitialArchive().members[0]?.id ?? null,
  );
  const [detailMember, setDetailMember] = useState<FamilyMember | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [prefillParents, setPrefillParents] = useState<string[] | undefined>(undefined);
  const [prefillGen, setPrefillGen] = useState<1 | 2 | 3 | 4 | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [failedHeroIds, setFailedHeroIds] = useState<Record<string, boolean>>({});
  const [previewCelebrationKey, setPreviewCelebrationKey] = useState<string | null>(null);
  const [balloonsPaused, setBalloonsPaused] = useState(false);
  const [balloonBurstKey, setBalloonBurstKey] = useState(0);

  const archive = activeFamilyId && cloudArchive ? cloudArchive : localArchive;
  const isCloudSynced = Boolean(user && activeFamilyId && cloudArchive);
  const isOwner = Boolean(
    user &&
      ((user.email ?? '').toLowerCase() === 'eisigi84@gmail.com' ||
        familyOwnerUid === user.uid),
  );

  // Persist local mode archive when not signed into cloud sync
  useEffect(() => {
    if (isCloudSynced) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localArchive));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [localArchive, isCloudSynced]);

  // Listen for Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError('');

      if (!nextUser) {
        setActiveFamilyId(null);
        setCloudArchive(null);
        setNeedsInvite(false);
        setFamilyOwnerUid(null);
        setAccessList([]);
        setInvites([]);
        return;
      }

      setSyncLoading(true);
      try {
        const result = await resolveOrBootstrapUserFamily(nextUser);
        setActiveFamilyId(result.familyId);
        setNeedsInvite(result.needsInvite);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Could not connect to cloud sync.');
      } finally {
        setSyncLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  // Attach bounded real-time Firestore listeners once authenticated and authorized
  useEffect(() => {
    if (!authReady || !user || !activeFamilyId) return;

    const familyPath = `families/${activeFamilyId}`;
    const membersPath = `${familyPath}/members`;
    const photosPath = `${familyPath}/photos`;
    const milestonesPath = `${familyPath}/milestones`;
    const guestbookPath = `${familyPath}/guestbook`;
    const notesPath = `${familyPath}/birthdayNotes`;
    const accessPath = `${familyPath}/access`;
    const invitesPath = `${familyPath}/invites`;

    let headerState = {
      familyName: SEED_FAMILY_ARCHIVE.familyName,
      tagline: SEED_FAMILY_ARCHIVE.tagline,
      heroPhotoUrl: SEED_FAMILY_ARCHIVE.heroPhotoUrl,
    };
    let membersState: FamilyMember[] = [];
    let photosState: FamilyPhoto[] = [];
    let milestonesState: FamilyMilestone[] = [];
    let guestbookState: GuestbookEntry[] = [];
    let notesState: string[] = [];

    const commitCloudState = () => {
      setCloudArchive({
        familyName: headerState.familyName,
        tagline: headerState.tagline,
        heroPhotoUrl: headerState.heroPhotoUrl,
        members: membersState,
        photos: photosState,
        milestones: milestonesState,
        guestbook: guestbookState,
        acknowledgedBirthdayKeys: notesState,
      });
    };

    const unsubFamily = onSnapshot(
      doc(db, familyPath),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        headerState = {
          familyName: typeof d.familyName === 'string' ? d.familyName : SEED_FAMILY_ARCHIVE.familyName,
          tagline: typeof d.tagline === 'string' ? d.tagline : SEED_FAMILY_ARCHIVE.tagline,
          heroPhotoUrl:
            typeof d.heroPhotoUrl === 'string' && d.heroPhotoUrl
              ? d.heroPhotoUrl
              : SEED_FAMILY_ARCHIVE.heroPhotoUrl,
        };
        setFamilyOwnerUid(typeof d.ownerUid === 'string' ? d.ownerUid : null);
        commitCloudState();
      },
      (error) => handleFirestoreError(error, OperationType.GET, familyPath),
    );

    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), limit(100)),
      (snap) => {
        membersState = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            role: String(data.role || 'Family Member'),
            generation: (Number(data.generation) || 2) as 1 | 2 | 3 | 4,
            birthDate: String(data.birthDate || '1990-01-01'),
            location: String(data.location || 'Family Home'),
            bio: String(data.bio || ''),
            favoriteMemory: String(data.favoriteMemory || ''),
            education:
              typeof data.education === 'string' && data.education ? data.education : undefined,
            graduationTitle:
              typeof data.graduationTitle === 'string' && data.graduationTitle
                ? data.graduationTitle
                : undefined,
            graduationDate:
              typeof data.graduationDate === 'string' && data.graduationDate
                ? data.graduationDate
                : undefined,
            avatarUrl:
              typeof data.avatarUrl === 'string' && data.avatarUrl ? data.avatarUrl : undefined,
            monogramTone: (data.monogramTone || 'pine') as FamilyMember['monogramTone'],
            spouseId: typeof data.spouseId === 'string' && data.spouseId ? data.spouseId : undefined,
            parentIds: Array.isArray(data.parentIds) ? data.parentIds.map(String) : [],
          };
        });
        commitCloudState();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, membersPath),
    );

    const unsubPhotos = onSnapshot(
      query(collection(db, photosPath), limit(100)),
      (snap) => {
        photosState = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            caption: String(data.caption || ''),
            dateTaken: String(data.dateTaken || '2026-01-01'),
            location: String(data.location || 'Family Home'),
            album: (data.album || 'Gatherings') as FamilyPhoto['album'],
            imageUrl: String(data.imageUrl || ''),
            memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
          };
        });
        commitCloudState();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, photosPath),
    );

    const unsubNotes = onSnapshot(
      query(collection(db, notesPath), limit(100)),
      (snap) => {
        notesState = snap.docs.map((d) => d.id);
        commitCloudState();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, notesPath),
    );

    const unsubAccess = onSnapshot(
      query(collection(db, accessPath), limit(50)),
      (snap) => {
        setAccessList(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              displayName: String(data.displayName || 'Family Member'),
              role: data.role === 'owner' ? 'owner' : 'member',
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, accessPath),
    );

    let unsubInvites: (() => void) | undefined;
    if ((user.email ?? '').toLowerCase() === 'eisigi84@gmail.com' || familyOwnerUid === user.uid) {
      unsubInvites = onSnapshot(
        query(collection(db, invitesPath), limit(50)),
        (snap) => {
          setInvites(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                email: String(data.email || ''),
                invitedByUid: String(data.invitedByUid || ''),
                status: data.status === 'accepted' ? 'accepted' : 'pending',
              };
            }),
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, invitesPath),
      );
    }

    const unsubMilestones = onSnapshot(
      query(collection(db, milestonesPath), limit(100)),
      (snap) => {
        milestonesState = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            date: String(data.date || '2026-01-01'),
            category: (data.category || 'Family') as FamilyMilestone['category'],
            description: String(data.description || ''),
            memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
            createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
          };
        });
        commitCloudState();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, milestonesPath),
    );

    const unsubGuestbook = onSnapshot(
      query(collection(db, guestbookPath), limit(100)),
      (snap) => {
        guestbookState = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorName: String(data.authorName || 'Family Member'),
            occasion: String(data.occasion || 'Family Note'),
            message: String(data.message || ''),
            targetMemberId:
              typeof data.targetMemberId === 'string' && data.targetMemberId
                ? data.targetMemberId
                : undefined,
            createdDate: String(data.createdDate || '2026-01-01'),
            createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
          };
        });
        commitCloudState();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, guestbookPath),
    );

    return () => {
      unsubFamily();
      unsubMembers();
      unsubPhotos();
      unsubNotes();
      unsubAccess();
      unsubInvites?.();
      unsubMilestones();
      unsubGuestbook();
    };
  }, [authReady, user, activeFamilyId, familyOwnerUid]);

  const upcomingBirthdays = useMemo(
    () => getUpcomingBirthdays(archive.members),
    [archive.members],
  );
  const upcomingGraduations = useMemo(
    () => getUpcomingGraduations(archive.members),
    [archive.members],
  );
  const nextBirthday = upcomingBirthdays[0] ?? null;

  const activeTodayBirthday = useMemo(
    () =>
      upcomingBirthdays.find(
        (b) => b.isToday || b.notificationKey === previewCelebrationKey,
      ) ?? null,
    [upcomingBirthdays, previewCelebrationKey],
  );
  const activeTodayGraduation = useMemo(
    () =>
      upcomingGraduations.find(
        (g) => g.isToday || g.notificationKey === previewCelebrationKey,
      ) ?? null,
    [upcomingGraduations, previewCelebrationKey],
  );
  const hasCelebrationToday = Boolean(activeTodayBirthday || activeTodayGraduation);

  const generationCount = useMemo(
    () => new Set(archive.members.map((m) => m.generation)).size,
    [archive.members],
  );

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleCreatePersonalCloud = async () => {
    if (!user) return;
    setSyncLoading(true);
    try {
      const famId = await createPersonalCloudFamily(user);
      setActiveFamilyId(famId);
      setNeedsInvite(false);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not create cloud archive.');
    } finally {
      setSyncLoading(false);
    }
  };

  const handleOpenAddMember = (parentIds?: string[], gen?: 1 | 2 | 3 | 4) => {
    setEditingMember(null);
    setPrefillParents(parentIds);
    setPrefillGen(gen);
    setIsFormOpen(true);
  };

  const handleSaveMember = async (saved: FamilyMember) => {
    if (isCloudSynced && user && activeFamilyId) {
      const exists = archive.members.some((m) => m.id === saved.id);
      await saveCloudMember(activeFamilyId, saved, user.uid, exists);

      // Sync spouse bidirectional link if changed
      for (const m of archive.members) {
        if (m.id === saved.id) continue;
        if (saved.spouseId && m.id === saved.spouseId && m.spouseId !== saved.id) {
          await saveCloudMember(activeFamilyId, { ...m, spouseId: saved.id }, user.uid, true);
        } else if (m.spouseId === saved.id && saved.spouseId !== m.id) {
          await saveCloudMember(activeFamilyId, { ...m, spouseId: undefined }, user.uid, true);
        }
      }
    } else {
      setLocalArchive((prev) => {
        const exists = prev.members.some((m) => m.id === saved.id);
        let nextMembers = exists
          ? prev.members.map((m) => (m.id === saved.id ? saved : m))
          : [...prev.members, saved];

        nextMembers = nextMembers.map((m) => {
          if (m.id === saved.id) return m;
          if (saved.spouseId && m.id === saved.spouseId) {
            return { ...m, spouseId: saved.id };
          }
          if (m.spouseId === saved.id && saved.spouseId !== m.id) {
            return { ...m, spouseId: undefined };
          }
          return m;
        });

        return { ...prev, members: nextMembers };
      });
    }

    setSelectedTreeMemberId(saved.id);
    if (detailMember?.id === saved.id) {
      setDetailMember(saved);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    if (isCloudSynced && user && activeFamilyId) {
      await deleteCloudMember(activeFamilyId, memberId);
      for (const m of archive.members) {
        if (m.id === memberId) continue;
        if (m.spouseId === memberId || m.parentIds.includes(memberId)) {
          await saveCloudMember(
            activeFamilyId,
            {
              ...m,
              spouseId: m.spouseId === memberId ? undefined : m.spouseId,
              parentIds: m.parentIds.filter((pid) => pid !== memberId),
            },
            user.uid,
            true,
          );
        }
      }
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        members: prev.members
          .filter((m) => m.id !== memberId)
          .map((m) => ({
            ...m,
            spouseId: m.spouseId === memberId ? undefined : m.spouseId,
            parentIds: m.parentIds.filter((pid) => pid !== memberId),
          })),
        photos: prev.photos.map((p) => ({
          ...p,
          memberIds: p.memberIds.filter((id) => id !== memberId),
        })),
      }));
    }

    if (selectedTreeMemberId === memberId) {
      setSelectedTreeMemberId(null);
    }
  };

  const handleAddPhoto = async (photo: FamilyPhoto) => {
    if (isCloudSynced && user && activeFamilyId) {
      await saveCloudPhoto(activeFamilyId, photo, user.uid);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        photos: [photo, ...prev.photos],
      }));
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (isCloudSynced && activeFamilyId) {
      await deleteCloudPhoto(activeFamilyId, photoId);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        photos: prev.photos.filter((p) => p.id !== photoId),
      }));
    }
  };

  const handleAddMilestone = async (milestone: FamilyMilestone) => {
    if (isCloudSynced && user && activeFamilyId) {
      await saveCloudMilestone(activeFamilyId, milestone, user.uid);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        milestones: [milestone, ...(prev.milestones ?? [])],
      }));
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (isCloudSynced && activeFamilyId) {
      await deleteCloudMilestone(activeFamilyId, milestoneId);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        milestones: (prev.milestones ?? []).filter((m) => m.id !== milestoneId),
      }));
    }
  };

  const handleAddGuestbookEntry = async (entry: GuestbookEntry) => {
    if (isCloudSynced && user && activeFamilyId) {
      await saveCloudGuestbookEntry(activeFamilyId, entry, user.uid);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        guestbook: [entry, ...(prev.guestbook ?? [])],
      }));
    }
  };

  const handleDeleteGuestbookEntry = async (entryId: string) => {
    if (isCloudSynced && activeFamilyId) {
      await deleteCloudGuestbookEntry(activeFamilyId, entryId);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        guestbook: (prev.guestbook ?? []).filter((e) => e.id !== entryId),
      }));
    }
  };

  const handleAcknowledgeBirthday = async (notificationKey: string) => {
    if (isCloudSynced && user && activeFamilyId) {
      await acknowledgeCloudBirthday(activeFamilyId, notificationKey, user.uid);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        acknowledgedBirthdayKeys: Array.from(
          new Set([...prev.acknowledgedBirthdayKeys, notificationKey]),
        ),
      }));
    }
  };

  const handleRestoreBirthdays = async () => {
    if (isCloudSynced && activeFamilyId) {
      await restoreCloudBirthdays(activeFamilyId, archive.acknowledgedBirthdayKeys);
    } else {
      setLocalArchive((prev) => ({
        ...prev,
        acknowledgedBirthdayKeys: [],
      }));
    }
  };

  const handleFocusInTree = (memberId: string) => {
    setSelectedTreeMemberId(memberId);
    const el = document.getElementById('tree');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <CelebrationBalloons
        active={hasCelebrationToday && !balloonsPaused}
        burstKey={balloonBurstKey}
      />

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB]">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            {archive.familyName}
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5563]"
          >
            <a
              href="#birthdays"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Birthdays
            </a>
            <a
              href="#tree"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Family Tree
            </a>
            <a
              href="#members"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Members
            </a>
            <a
              href="#gallery"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Gallery
            </a>
            <a
              href="#timeline"
              className="hover:text-[#111827] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Timeline
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action (+ mobile menu toggle) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenAddMember()}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Member</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-[#E5E7EB] text-[#111827]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="md:hidden border-t border-[#E5E7EB] bg-white px-6 py-3 flex items-center justify-between gap-4 overflow-x-auto text-sm font-medium text-[#374151]"
          >
            <a
              href="#birthdays"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 whitespace-nowrap shrink-0"
            >
              Birthdays
            </a>
            <a
              href="#tree"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 whitespace-nowrap shrink-0"
            >
              Family Tree
            </a>
            <a
              href="#members"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 whitespace-nowrap shrink-0"
            >
              Members
            </a>
            <a
              href="#gallery"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 whitespace-nowrap shrink-0"
            >
              Gallery
            </a>
            <a
              href="#timeline"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 whitespace-nowrap shrink-0"
            >
              Timeline
            </a>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Split-Screen Editorial Hero */}
        <section className="py-12 md:py-16">
          <div className="max-w-[1280px] mx-auto px-6 md:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Column: Typographic Anchor */}
              <div className="lg:col-span-5 flex flex-col justify-between py-2">
                <div>
                  <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-4">
                    Private Family Archive
                  </p>
                  <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-[#111827] leading-[1.08] text-balance">
                    Our family, gathered in one quiet place.
                  </h1>
                  <p className="mt-5 text-base text-[#4B5563] leading-relaxed max-w-prose">
                    {archive.tagline} Explore how every branch connects, revisit favorite
                    photographs, and never miss a birthday around the table.
                  </p>
                </div>

                <div className="mt-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href="#tree"
                      className="h-11 px-5 inline-flex items-center justify-center text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors whitespace-nowrap"
                    >
                      Explore Family Tree
                    </a>
                    <a
                      href="#birthdays"
                      className="h-11 px-4 inline-flex items-center justify-center text-sm font-medium text-[#111827] border border-[#D1D5DB] bg-white rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                    >
                      Upcoming Birthdays
                    </a>
                  </div>

                  {/* Shared Cloud Sync & Login Bar */}
                  <div className="pt-4 border-t border-[#E5E7EB]">
                    {!user ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[#6B7280]">
                          Sign in to sync across family devices
                        </span>
                        <button
                          type="button"
                          onClick={handleGoogleSignIn}
                          className="h-9 px-3.5 inline-flex items-center gap-2 text-xs font-medium bg-white border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                        >
                          <LogIn className="w-3.5 h-3.5 text-[#164E3F]" />
                          <span>Sign in with Google</span>
                        </button>
                      </div>
                    ) : syncLoading ? (
                      <p className="text-xs text-[#6B7280]">Connecting to cloud archive...</p>
                    ) : needsInvite ? (
                      <div className="p-3.5 bg-white border border-[#E5E7EB] rounded-xl space-y-2.5">
                        <p className="text-xs text-[#374151]">
                          Signed in as <strong>{user.email}</strong>. Ask the Isambe family owner to
                          invite your email, or start your own cloud archive.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCreatePersonalCloud}
                            className="h-8 px-3 text-xs font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
                          >
                            Create My Cloud Archive
                          </button>
                          <button
                            type="button"
                            onClick={handleSignOut}
                            className="h-8 px-3 text-xs font-medium border border-[#D1D5DB] text-[#374151] rounded-lg hover:bg-[#F3F4F6]"
                          >
                            Sign Out
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[#4B5563]">
                          Cloud synced as <strong className="text-[#111827]">{user.displayName || user.email}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsCloudModalOpen(true)}
                          className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                        >
                          <Cloud className="w-3.5 h-3.5 text-[#164E3F]" />
                          <span>Sync & Sharing</span>
                        </button>
                      </div>
                    )}
                    {authError && (
                      <p className="text-xs text-[#B91C1C] mt-2">{authError}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Merged Unified Family Portrait Frame */}
              <div className="lg:col-span-7">
                {(() => {
                  const preferredOrder = ['david', 'violet', 'wendy', 'eugene'];
                  const ordered = preferredOrder
                    .map((id) => archive.members.find((m) => m.id === id))
                    .filter((m): m is FamilyMember => Boolean(m));
                  const spotlightMembers =
                    ordered.length === 4 ? ordered : archive.members.slice(0, 4);

                  return (
                    <div className="relative h-full min-h-[360px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-[#E5E7EB] bg-[#18181B]">
                      <div className="grid grid-cols-2 sm:grid-cols-4 w-full h-full min-h-[360px] lg:min-h-[440px]">
                        {spotlightMembers.map((member, idx) => {
                          const hasPhoto = Boolean(member.avatarUrl) && !failedHeroIds[member.id];
                          return (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => setDetailMember(member)}
                              aria-label={`View ${member.name}'s profile`}
                              className="group relative w-full h-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                            >
                              {hasPhoto ? (
                                <img
                                  src={member.avatarUrl}
                                  alt={member.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedHeroIds((prev) => ({ ...prev, [member.id]: true }))
                                  }
                                  className="w-full h-full object-cover object-[50%_15%] contrast-[1.03] transition-transform duration-300 group-hover:scale-[1.04]"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center font-display text-2xl font-semibold text-white bg-[#164E3F]">
                                  {member.name
                                    .split(' ')
                                    .slice(0, 2)
                                    .map((p) => p[0])
                                    .join('')}
                                </div>
                              )}
                              {/* Subtle soft seam blend between panels */}
                              {idx > 0 && (
                                <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/25 to-transparent" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Unified measured contrast scrim & caption */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      <div className="pointer-events-none absolute bottom-5 left-5 right-5 text-white flex flex-wrap items-end justify-between gap-2">
                        <div>
                          <p className="text-xs text-white/80">
                            {archive.familyName} <span aria-hidden="true">·</span> Together in One Frame
                          </p>
                          <p className="font-display text-lg sm:text-xl font-semibold text-white mt-0.5">
                            {spotlightMembers.map((m) => m.name.split(' ')[0]).join(' · ')}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Full-Width 4-Column Summary Strip Below Hero Split */}
            <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E7EB] rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5E7EB]">
              <div className="p-5 md:p-6">
                <p className="text-xs text-[#6B7280]">Family Members</p>
                <p className="text-2xl font-display font-semibold text-[#111827] mt-1 tabular-nums">
                  {archive.members.length}
                </p>
              </div>
              <div className="p-5 md:p-6">
                <p className="text-xs text-[#6B7280]">Generations</p>
                <p className="text-2xl font-display font-semibold text-[#111827] mt-1 tabular-nums">
                  {generationCount}
                </p>
              </div>
              <a
                href="#birthdays"
                className={`p-5 md:p-6 transition-colors block rounded-bl-2xl lg:rounded-none ${
                  hasCelebrationToday ? 'bg-[#FFFBEB] hover:bg-[#FEF3C7]/60' : 'hover:bg-[#F8F9FA]'
                }`}
              >
                <p
                  className={`text-xs ${
                    hasCelebrationToday ? 'font-medium text-[#B45309]' : 'text-[#6B7280]'
                  }`}
                >
                  {hasCelebrationToday ? 'Celebrating Today' : 'Next Birthday'}
                </p>
                <p
                  className={`text-lg md:text-xl font-display font-semibold mt-1 truncate tabular-nums ${
                    hasCelebrationToday ? 'text-[#B45309]' : 'text-[#164E3F]'
                  }`}
                >
                  {activeTodayBirthday
                    ? `Happy Birthday, ${activeTodayBirthday.member.name.split(' ')[0]}!`
                    : activeTodayGraduation
                      ? `Congrats, ${activeTodayGraduation.member.name.split(' ')[0]}!`
                      : nextBirthday
                        ? `${nextBirthday.member.name.split(' ')[0]} · ${nextBirthday.countdownLabel}`
                        : 'None scheduled'}
                </p>
              </a>
              <a
                href="#gallery"
                className="p-5 md:p-6 hover:bg-[#F8F9FA] transition-colors block rounded-br-2xl lg:rounded-r-2xl"
              >
                <p className="text-xs text-[#6B7280]">Archived Photos</p>
                <p className="text-2xl font-display font-semibold text-[#111827] mt-1 tabular-nums">
                  {archive.photos.length}
                </p>
              </a>
            </div>
          </div>
        </section>

        {/* Upcoming Birthday Notifications */}
        <BirthdayNotificationsSection
          members={archive.members}
          acknowledgedKeys={archive.acknowledgedBirthdayKeys}
          previewCelebrationKey={previewCelebrationKey}
          balloonsPaused={balloonsPaused}
          onAcknowledge={handleAcknowledgeBirthday}
          onRestoreDismissed={handleRestoreBirthdays}
          onSelectMember={(m) => setDetailMember(m)}
          onSetPreviewCelebrationKey={(key) => {
            setPreviewCelebrationKey(key);
            if (key) {
              setBalloonsPaused(false);
              setBalloonBurstKey((k) => k + 1);
            }
          }}
          onToggleBalloons={() => setBalloonsPaused((v) => !v)}
          onSendMoreBalloons={() => {
            setBalloonsPaused(false);
            setBalloonBurstKey((k) => k + 1);
          }}
        />

        {/* Interactive Family Tree */}
        <FamilyTreeSection
          members={archive.members}
          selectedMemberId={selectedTreeMemberId}
          onSelectMember={(id) => setSelectedTreeMemberId(id)}
          onOpenMemberDetail={(m) => setDetailMember(m)}
          onAddRelative={handleOpenAddMember}
        />

        {/* Members Directory */}
        <MembersDirectorySection
          members={archive.members}
          onSelectMember={(m) => setDetailMember(m)}
          onAddMember={() => handleOpenAddMember()}
        />

        {/* Photo Gallery */}
        <PhotoGallerySection
          photos={archive.photos}
          members={archive.members}
          onAddPhoto={handleAddPhoto}
          onDeletePhoto={handleDeletePhoto}
          onSelectMember={(m) => setDetailMember(m)}
        />

        {/* Family Timeline & Guestbook */}
        <TimelineGuestbookSection
          milestones={archive.milestones ?? []}
          guestbook={archive.guestbook ?? []}
          members={archive.members}
          currentUserName={user?.displayName || undefined}
          currentUserUid={user?.uid}
          isOwner={isOwner}
          onAddMilestone={handleAddMilestone}
          onDeleteMilestone={handleDeleteMilestone}
          onAddGuestbookEntry={handleAddGuestbookEntry}
          onDeleteGuestbookEntry={handleDeleteGuestbookEntry}
          onSelectMember={(m) => setDetailMember(m)}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white py-10">
        <div className="max-w-[1280px] mx-auto px-6 md:px-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="font-display text-base font-semibold text-[#111827]">
              {archive.familyName}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">
              {isCloudSynced
                ? 'Synced live with Firebase across authorized household accounts.'
                : 'Saved locally in your browser. Sign in with Google for shared cloud sync.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsCloudModalOpen(true)}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-[#164E3F]" />
              <span>{user ? 'Sync & Sharing' : 'Sign In & Sync'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="h-9 px-4 text-xs font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
            >
              Customize & Backup
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <MemberDetailModal
        member={detailMember}
        allMembers={archive.members}
        onClose={() => setDetailMember(null)}
        onSelectRelative={(rel) => setDetailMember(rel)}
        onFocusInTree={handleFocusInTree}
        onEdit={(m) => {
          setDetailMember(null);
          setEditingMember(m);
          setPrefillParents(undefined);
          setPrefillGen(undefined);
          setIsFormOpen(true);
        }}
        onDelete={handleDeleteMember}
      />

      <MemberFormModal
        isOpen={isFormOpen}
        editingMember={editingMember}
        allMembers={archive.members}
        prefillParentIds={prefillParents}
        prefillGeneration={prefillGen}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSaveMember}
      />

      <ArchiveSettingsModal
        isOpen={isSettingsOpen}
        archive={archive}
        onClose={() => setIsSettingsOpen(false)}
        onUpdateHeader={async (familyName, tagline) => {
          if (isCloudSynced && activeFamilyId) {
            await updateCloudFamilyHeader(activeFamilyId, familyName, tagline);
          } else {
            setLocalArchive((prev) => ({ ...prev, familyName, tagline }));
          }
        }}
        onImportArchive={(imported) => {
          setLocalArchive(imported);
          setSelectedTreeMemberId(imported.members[0]?.id ?? null);
        }}
        onResetSample={() => {
          setLocalArchive(SEED_FAMILY_ARCHIVE);
          setSelectedTreeMemberId(SEED_FAMILY_ARCHIVE.members[0]?.id ?? null);
        }}
      />

      <CloudSyncModal
        isOpen={isCloudModalOpen}
        user={user}
        activeFamilyId={activeFamilyId}
        isOwner={isOwner}
        accessList={accessList}
        invites={invites}
        authError={authError}
        onClose={() => setIsCloudModalOpen(false)}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onInviteEmail={async (email) => {
          if (!activeFamilyId || !user) return;
          await createFamilyInvite(activeFamilyId, email, user.uid);
        }}
        onRevokeInvite={async (inviteId) => {
          if (!activeFamilyId) return;
          await revokeFamilyInvite(activeFamilyId, inviteId);
        }}
        onRemoveAccess={async (uid) => {
          if (!activeFamilyId) return;
          await removeFamilyAccess(activeFamilyId, uid);
        }}
      />
    </div>
  );
}
