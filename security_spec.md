# eRejuvinate Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Anti-Escalation**: A user document at `/users/{userId}` can only be created by `request.auth.uid == userId` with verified email, and non-admins can only initialize `role` to `'individual'` or `'family'`. `uid`, `role`, and `createdAt` are immutable after creation.
2. **PII Isolation**: Email, phone, and currency/country PII live solely in `/users/{userId}/private/info` and can only be read or written by the owning user or a verified admin.
3. **Master Gate Ownership**: All subcollections under `/individuals/{individualId}` (`readings`, `dietLogs`, `medicines`, `healthSkills`, `whatsappContacts`, `whatsappActivities`) validate both `ownerUid == request.auth.uid` AND parent `/individuals/{individualId}` existence + `ownerUid == request.auth.uid`.
4. **Path Variable Hardening**: Every document ID path variable must satisfy `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, `size <= 128`).
5. **Temporal & Schema Integrity**: `createdAt` and `updatedAt` must equal `request.time`. All documents reject unknown keys via `hasAll(...) && hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Self-Admin Role Escalation**: Create `/users/attacker` with `{ uid: "attacker", role: "platform_admin", ... }`.
2. **Ghost / Shadow Field Injection**: Create `/individuals/ind-1` with an extra `{ isVerified: true }` field.
3. **Unverified Email Spoof**: Write `/users/uid-1/private/info` with `email_verified: false` even if email matches admin.
4. **ID Poisoning**: Create `/individuals/bad..id$with/slashes` or a 200-char document ID.
5. **Cross-Tenant PII Read**: Authenticated user A reads `/users/userB/private/info`.
6. **Orphaned Subcollection Write**: Create `/individuals/nonexistent/readings/r1` without an existing parent `/individuals/nonexistent`.
7. **Foreign Parent Hijack**: User A creates `/individuals/userB_ind/readings/r1` with `ownerUid: userA`.
8. **Blanket Collection Scraping**: User A runs `list` on `/individuals` without filtering `where('ownerUid', '==', userA)`.
9. **Immutable Timestamp Backdating**: Create `/individuals/ind-1/readings/r1` with a client-supplied past `createdAt` instead of `request.time`.
10. **Immutable Owner Swap**: Update `/individuals/ind-1` attempting to change `ownerUid` or `createdAt`.
11. **Value Type Poisoning**: Update `/individuals/ind-1/medicines/m1` setting `todayStatus: "hacked_status"` or `name: 12345`.
12. **Admin Registry Tampering**: Non-admin writes `/admins/attacker` to grant themselves admin privileges.
