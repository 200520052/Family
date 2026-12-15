import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SEED_FAMILY_ARCHIVE } from '../data/seedFamily';
import { FamilyMember, FamilyMilestone, FamilyPhoto, GuestbookEntry } from '../types/family';

export const ISAMBE_FAMILY_ID = 'isambe-family';
const BOOTSTRAPPED_OWNER_EMAIL = 'eisigi84@gmail.com';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function clampString(val: string | undefined, max: number, fallback = ''): string {
  const str = (val ?? fallback).trim();
  return str.slice(0, max);
}

function normalizeDate(dateStr: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : '1990-01-01';
}

function normalizeOptionalDate(dateStr?: string): string {
  const cleaned = (dateStr ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(cleaned) ? cleaned : '';
}

export function buildMemberFirestorePayload(
  member: FamilyMember,
  actorUid: string,
  isCreate: boolean,
) {
  const base: Record<string, unknown> = {
    id: sanitizeId(member.id),
    name: clampString(member.name, 100, 'Family Member'),
    role: clampString(member.role, 60, 'Family Member'),
    generation: Math.min(4, Math.max(1, Math.round(Number(member.generation) || 2))),
    birthDate: normalizeDate(member.birthDate),
    location: clampString(member.location, 100, 'Family Home'),
    bio: clampString(member.bio, 500, ''),
    favoriteMemory: clampString(member.favoriteMemory, 300, ''),
    monogramTone: ['pine', 'slate', 'amber', 'plum', 'ocean'].includes(member.monogramTone)
      ? member.monogramTone
      : 'pine',
    parentIds: (member.parentIds || [])
      .filter(Boolean)
      .slice(0, 2)
      .map((id) => sanitizeId(id)),
    updatedAt: serverTimestamp(),
  };

  const cleanEdu = clampString(member.education, 200);
  const cleanGradTitle = clampString(member.graduationTitle, 140);
  const cleanGradDate = normalizeOptionalDate(member.graduationDate);

  if (isCreate) {
    if (cleanEdu) base.education = cleanEdu;
    if (cleanGradTitle) base.graduationTitle = cleanGradTitle;
    if (cleanGradDate) base.graduationDate = cleanGradDate;
  } else {
    base.education = cleanEdu;
    base.graduationTitle = cleanGradTitle;
    base.graduationDate = cleanGradDate;
  }

  if (member.avatarUrl && member.avatarUrl.trim()) {
    base.avatarUrl = member.avatarUrl.trim().slice(0, 200000);
  } else if (!isCreate) {
    base.avatarUrl = '';
  }

  if (member.spouseId && member.spouseId.trim()) {
    base.spouseId = sanitizeId(member.spouseId);
  } else if (!isCreate) {
    base.spouseId = '';
  }

  if (isCreate) {
    base.createdBy = sanitizeId(actorUid);
    base.createdAt = serverTimestamp();
  }

  return base;
}

export function buildPhotoFirestorePayload(photo: FamilyPhoto, actorUid: string) {
  return {
    id: sanitizeId(photo.id),
    title: clampString(photo.title, 120, 'Family Moment'),
    caption: clampString(photo.caption, 500, ''),
    dateTaken: normalizeDate(photo.dateTaken),
    location: clampString(photo.location, 100, 'Family Home'),
    album: ['Gatherings', 'Outdoors', 'Home Life', 'Portraits'].includes(photo.album)
      ? photo.album
      : 'Gatherings',
    imageUrl: photo.imageUrl.trim().slice(0, 200000),
    memberIds: (photo.memberIds || [])
      .filter(Boolean)
      .slice(0, 25)
      .map((id) => sanitizeId(id)),
    uploadedBy: sanitizeId(actorUid),
    createdAt: serverTimestamp(),
  };
}

export function buildMilestoneFirestorePayload(milestone: FamilyMilestone, actorUid: string) {
  return {
    id: sanitizeId(milestone.id),
    title: clampString(milestone.title, 120, 'Family Milestone'),
    date: normalizeDate(milestone.date),
    category: ['Graduation', 'Family', 'Gathering', 'Achievement'].includes(milestone.category)
      ? milestone.category
      : 'Family',
    description: clampString(milestone.description, 400, ''),
    memberIds: (milestone.memberIds || [])
      .filter(Boolean)
      .slice(0, 25)
      .map((id) => sanitizeId(id)),
    createdBy: sanitizeId(actorUid),
    createdAt: serverTimestamp(),
  };
}

export function buildGuestbookFirestorePayload(entry: GuestbookEntry, actorUid: string) {
  const payload: Record<string, unknown> = {
    id: sanitizeId(entry.id),
    authorName: clampString(entry.authorName, 80, 'Family Member'),
    occasion: clampString(entry.occasion, 60, 'Family Note'),
    message: clampString(entry.message, 500, ''),
    createdDate: normalizeDate(entry.createdDate),
    createdBy: sanitizeId(actorUid),
    createdAt: serverTimestamp(),
  };
  if (entry.targetMemberId && entry.targetMemberId.trim()) {
    payload.targetMemberId = sanitizeId(entry.targetMemberId);
  }
  return payload;
}

export async function resolveOrBootstrapUserFamily(
  user: User,
): Promise<{ familyId: string | null; needsInvite: boolean }> {
  const email = (user.email ?? '').toLowerCase();
  const displayName = clampString(user.displayName || email.split('@')[0] || 'Family Member', 100);

  // 1. Check if bootstrapped Isambe owner
  if (email === BOOTSTRAPPED_OWNER_EMAIL && user.emailVerified) {
    const familyRef = doc(db, 'families', ISAMBE_FAMILY_ID);
    let familySnap;
    try {
      familySnap = await getDoc(familyRef);
    } catch (err) {
      // If family doc doesn't exist yet, getDoc on missing doc can throw permission-denied if rules check exists()
      // Only bootstrap if not found
      familySnap = null;
      const errMsg = err instanceof Error ? err.message : String(err);
      if (!errMsg.toLowerCase().includes('permission')) {
        handleFirestoreError(err, OperationType.GET, `families/${ISAMBE_FAMILY_ID}`);
      }
    }

    if (!familySnap || !familySnap.exists()) {
      const batch = writeBatch(db);
      batch.set(familyRef, {
        familyName: clampString(SEED_FAMILY_ARCHIVE.familyName, 80),
        tagline: clampString(SEED_FAMILY_ARCHIVE.tagline, 240),
        heroPhotoUrl: clampString(SEED_FAMILY_ARCHIVE.heroPhotoUrl, 2000),
        ownerUid: sanitizeId(user.uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const accessRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'access', user.uid);
      batch.set(accessRef, {
        uid: sanitizeId(user.uid),
        displayName,
        role: 'owner',
        joinedAt: serverTimestamp(),
      });

      for (const m of SEED_FAMILY_ARCHIVE.members) {
        const mRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'members', m.id);
        batch.set(mRef, buildMemberFirestorePayload(m, user.uid, true));
      }

      for (const ms of SEED_FAMILY_ARCHIVE.milestones ?? []) {
        const msRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'milestones', ms.id);
        batch.set(msRef, buildMilestoneFirestorePayload(ms, user.uid));
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `families/${ISAMBE_FAMILY_ID}`);
      }
      return { familyId: ISAMBE_FAMILY_ID, needsInvite: false };
    }

    // Ensure owner access doc exists
    const accessRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'access', user.uid);
    try {
      const accessSnap = await getDoc(accessRef);
      if (!accessSnap.exists()) {
        await setDoc(accessRef, {
          uid: sanitizeId(user.uid),
          displayName,
          role: 'owner',
          joinedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `families/${ISAMBE_FAMILY_ID}/access/${user.uid}`);
    }

    // Populate initial profile pictures on existing seed members once if not set yet
    try {
      const syncedKey = 'isambe_avatars_synced_v1';
      if (!localStorage.getItem(syncedKey)) {
        const batch = writeBatch(db);
        let hasUpdates = false;
        for (const m of SEED_FAMILY_ARCHIVE.members) {
          if (!m.avatarUrl) continue;
          const mRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'members', m.id);
          const mSnap = await getDoc(mRef);
          if (mSnap.exists() && !mSnap.data().avatarUrl) {
            batch.update(mRef, {
              avatarUrl: m.avatarUrl,
              updatedAt: serverTimestamp(),
            });
            hasUpdates = true;
          }
        }
        if (hasUpdates) {
          await batch.commit();
        }
        localStorage.setItem(syncedKey, '1');
      }
    } catch {
      // Non-fatal if offline or storage unavailable
    }

    // Backfill education & graduation milestone fields on existing seed members once
    try {
      const milestoneSyncKey = 'isambe_milestones_synced_v1';
      if (!localStorage.getItem(milestoneSyncKey)) {
        const batch = writeBatch(db);
        let hasUpdates = false;
        for (const m of SEED_FAMILY_ARCHIVE.members) {
          if (!m.education && !m.graduationTitle && !m.graduationDate) continue;
          const mRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'members', m.id);
          const mSnap = await getDoc(mRef);
          if (mSnap.exists()) {
            const existingData = mSnap.data();
            const patch: Record<string, unknown> = {};
            if (!existingData.education && m.education) {
              patch.education = m.education;
            }
            if (!existingData.graduationTitle && m.graduationTitle) {
              patch.graduationTitle = m.graduationTitle;
            }
            if (!existingData.graduationDate && m.graduationDate) {
              patch.graduationDate = m.graduationDate;
            }
            if (Object.keys(patch).length > 0) {
              patch.updatedAt = serverTimestamp();
              batch.update(mRef, patch);
              hasUpdates = true;
            }
          }
        }
        if (hasUpdates) {
          await batch.commit();
        }
        localStorage.setItem(milestoneSyncKey, '1');
      }
    } catch {
      // Non-fatal if offline or storage unavailable
    }

    // Seed initial timeline milestones once for already-bootstrapped Isambe families
    try {
      const timelineSyncKey = 'isambe_timeline_seeded_v2';
      if (!localStorage.getItem(timelineSyncKey)) {
        const batch = writeBatch(db);
        let hasUpdates = false;
        for (const ms of SEED_FAMILY_ARCHIVE.milestones ?? []) {
          const msRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'milestones', ms.id);
          const msSnap = await getDoc(msRef);
          if (!msSnap.exists()) {
            batch.set(msRef, buildMilestoneFirestorePayload(ms, user.uid));
            hasUpdates = true;
          }
        }
        if (hasUpdates) {
          await batch.commit();
        }
        localStorage.setItem(timelineSyncKey, '1');
      }
    } catch {
      // Non-fatal if offline or storage unavailable
    }

    return { familyId: ISAMBE_FAMILY_ID, needsInvite: false };
  }

  // 2. Non-owner: check existing access in Isambe family
  const accessRef = doc(db, 'families', ISAMBE_FAMILY_ID, 'access', user.uid);
  try {
    const accessSnap = await getDoc(accessRef);
    if (accessSnap.exists()) {
      return { familyId: ISAMBE_FAMILY_ID, needsInvite: false };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `families/${ISAMBE_FAMILY_ID}/access/${user.uid}`);
  }

  // 3. Check for pending invite matching verified email
  if (email && user.emailVerified) {
    const invitesPath = `families/${ISAMBE_FAMILY_ID}/invites`;
    try {
      const inviteQ = query(
        collection(db, invitesPath),
        where('email', '==', email),
        limit(1),
      );
      const inviteSnap = await getDocs(inviteQ);
      const pendingDoc = inviteSnap.docs.find((d) => d.data().status === 'pending');
      if (pendingDoc) {
        const batch = writeBatch(db);
        batch.update(pendingDoc.ref, {
          status: 'accepted',
          acceptedByUid: sanitizeId(user.uid),
        });
        batch.set(accessRef, {
          uid: sanitizeId(user.uid),
          displayName,
          role: 'member',
          joinedAt: serverTimestamp(),
          inviteId: pendingDoc.id,
        });
        await batch.commit();
        return { familyId: ISAMBE_FAMILY_ID, needsInvite: false };
      }
    } catch {
      // No invite or family not yet initialized
    }
  }

  // 4. Check if user created their own personal cloud family
  try {
    const personalQ = query(
      collection(db, 'families'),
      where('ownerUid', '==', user.uid),
      limit(1),
    );
    const personalSnap = await getDocs(personalQ);
    if (!personalSnap.empty) {
      return { familyId: personalSnap.docs[0].id, needsInvite: false };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'families');
  }

  return { familyId: null, needsInvite: true };
}

export async function createPersonalCloudFamily(user: User): Promise<string> {
  const familyId = sanitizeId(`family-${user.uid}`);
  const displayName = clampString(
    user.displayName || user.email?.split('@')[0] || 'Family Owner',
    100,
  );
  const batch = writeBatch(db);

  batch.set(doc(db, 'families', familyId), {
    familyName: 'My Family',
    tagline: 'Private family tree, photo gallery, and upcoming birthdays.',
    heroPhotoUrl: SEED_FAMILY_ARCHIVE.heroPhotoUrl,
    ownerUid: sanitizeId(user.uid),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'families', familyId, 'access', user.uid), {
    uid: sanitizeId(user.uid),
    displayName,
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${familyId}`);
  }
  return familyId;
}

export async function saveCloudMember(
  familyId: string,
  member: FamilyMember,
  actorUid: string,
  exists: boolean,
) {
  const memberId = sanitizeId(member.id);
  const path = `families/${familyId}/members/${memberId}`;
  const ref = doc(db, 'families', familyId, 'members', memberId);
  try {
    if (exists) {
      const payload = buildMemberFirestorePayload(member, actorUid, false);
      await updateDoc(ref, payload);
    } else {
      const payload = buildMemberFirestorePayload(member, actorUid, true);
      await setDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCloudMember(familyId: string, memberId: string) {
  const path = `families/${familyId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'members', memberId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudPhoto(familyId: string, photo: FamilyPhoto, actorUid: string) {
  const photoId = sanitizeId(photo.id);
  const path = `families/${familyId}/photos/${photoId}`;
  try {
    await setDoc(
      doc(db, 'families', familyId, 'photos', photoId),
      buildPhotoFirestorePayload(photo, actorUid),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCloudPhoto(familyId: string, photoId: string) {
  const path = `families/${familyId}/photos/${photoId}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'photos', photoId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateCloudFamilyHeader(
  familyId: string,
  familyName: string,
  tagline: string,
) {
  const path = `families/${familyId}`;
  try {
    await updateDoc(doc(db, 'families', familyId), {
      familyName: clampString(familyName, 80, 'Isambe Family'),
      tagline: clampString(tagline, 240, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function acknowledgeCloudBirthday(
  familyId: string,
  noteKey: string,
  actorUid: string,
) {
  const cleanKey = sanitizeId(noteKey);
  const path = `families/${familyId}/birthdayNotes/${cleanKey}`;
  try {
    await setDoc(doc(db, 'families', familyId, 'birthdayNotes', cleanKey), {
      noteKey: cleanKey,
      acknowledgedBy: sanitizeId(actorUid),
      acknowledgedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function restoreCloudBirthdays(familyId: string, noteKeys: string[]) {
  if (noteKeys.length === 0) return;
  const batch = writeBatch(db);
  noteKeys.forEach((key) => {
    batch.delete(doc(db, 'families', familyId, 'birthdayNotes', sanitizeId(key)));
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `families/${familyId}/birthdayNotes`);
  }
}

export async function createFamilyInvite(
  familyId: string,
  email: string,
  actorUid: string,
) {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  const inviteId = `inv-${Date.now()}`;
  const path = `families/${familyId}/invites/${inviteId}`;
  try {
    await setDoc(doc(db, 'families', familyId, 'invites', inviteId), {
      id: inviteId,
      email: cleanEmail,
      invitedByUid: sanitizeId(actorUid),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function revokeFamilyInvite(familyId: string, inviteId: string) {
  const path = `families/${familyId}/invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'invites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function removeFamilyAccess(familyId: string, targetUid: string) {
  const path = `families/${familyId}/access/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'access', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudMilestone(
  familyId: string,
  milestone: FamilyMilestone,
  actorUid: string,
) {
  const milestoneId = sanitizeId(milestone.id);
  const path = `families/${familyId}/milestones/${milestoneId}`;
  try {
    await setDoc(
      doc(db, 'families', familyId, 'milestones', milestoneId),
      buildMilestoneFirestorePayload(milestone, actorUid),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCloudMilestone(familyId: string, milestoneId: string) {
  const path = `families/${familyId}/milestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'milestones', milestoneId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudGuestbookEntry(
  familyId: string,
  entry: GuestbookEntry,
  actorUid: string,
) {
  const entryId = sanitizeId(entry.id);
  const path = `families/${familyId}/guestbook/${entryId}`;
  try {
    await setDoc(
      doc(db, 'families', familyId, 'guestbook', entryId),
      buildGuestbookFirestorePayload(entry, actorUid),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCloudGuestbookEntry(familyId: string, entryId: string) {
  const path = `families/${familyId}/guestbook/${entryId}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'guestbook', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
