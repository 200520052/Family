# Security Specification & Red Team Audit — Isambe Family Archive

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied (`allow read, write: if false`).
2. **Verified Auth & Master Gate**: Only verified Google-authenticated users (`request.auth.token.email_verified == true`) with an active `/families/{familyId}/access/{uid}` membership (or bootstrapped owner `eisigi84@gmail.com`) may read or mutate `/families/{familyId}` subcollections.
3. **No Self-Assigned Roles**: A user cannot create an `/access/{uid}` document with `role: 'member'` unless they hold a `pending` invite in `/invites/{inviteId}` matching `request.auth.token.email` and atomically transition that invite to `accepted` in the same batch (`getAfter`).
4. **PII Isolation**: Invited email addresses live exclusively in `/invites/{inviteId}`, readable only by the family owner or the specific invited user whose verified email matches `resource.data.email`. Shared `members`, `photos`, and `birthdayNotes` documents contain zero email/phone PII.
5. **Immutable Audit Fields & Server Timestamps**: `ownerUid`, `createdBy`, `uploadedBy`, `createdAt` cannot be modified after creation, and timestamps must equal `request.time`.
6. **Strict Payload & Size Bounds**: Every document checks `keys().hasAll(...)` and `keys().hasOnly(...)`, path IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), strings enforce `.size()`, and arrays enforce `.size()` + element type checks.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unauthenticated read of `/families/isambe-family/members/david`** -> `PERMISSION_DENIED`
2. **Unverified email token (`email_verified: false`) attempting owner write** -> `PERMISSION_DENIED`
3. **Self-joining `/families/isambe-family/access/attackerUid` without an invite** -> `PERMISSION_DENIED`
4. **Privilege escalation: invited member setting `role: 'owner'` in `/access/{uid}`** -> `PERMISSION_DENIED`
5. **Shadow field injection (`isAdmin: true`) on member create** -> `PERMISSION_DENIED`
6. **Update-gap attack modifying `createdBy` or `createdAt` on member update** -> `PERMISSION_DENIED`
7. **Forged client timestamp (`createdAt != request.time`)** -> `PERMISSION_DENIED`
8. **ID poisoning with 500-char or invalid-character `memberId`** -> `PERMISSION_DENIED`
9. **Array type poisoning (`parentIds: [123]`) or oversized `parentIds` (`size > 2`)** -> `PERMISSION_DENIED`
10. **PII scraping: non-owner listing `/families/isambe-family/invites` without matching email** -> `PERMISSION_DENIED`
11. **Replay of an already `accepted` invite to re-grant access** -> `PERMISSION_DENIED`
12. **Member deleting a photo uploaded by another family member (`uploadedBy != uid`)** -> `PERMISSION_DENIED`
