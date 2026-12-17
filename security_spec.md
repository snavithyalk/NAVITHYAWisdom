# Security Specification — Navithya Nanasala (`com-navithya`)

## 1. Data Invariants
1. **Default Deny:** Unmatched paths under `/databases/{database}/documents` are unconditionally denied (`/{document=**}`).
2. **Email Verification Mandate:** All writes and admin/owner privileges require `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner & Admin PII Isolation (`/students/{studentId}` & `/payments/{paymentId}`):** Student phone numbers, guardian contacts, emergency contacts, DOB, signatures, and payment slips may only be read (`get` / `list`) by the document's `ownerUid` or a verified admin (`snavithya@gmail.com` or `/admins/{uid}`).
4. **No Self-Approved Subscriptions:** Students can create `/students/{studentId}` only with `subscriptionStatus == 'none'` and `ownerUid == request.auth.uid`, and cannot alter `subscriptionStatus`, `ownerUid`, `refNo`, or `createdAt` during updates. Only admins can set `subscriptionStatus: 'approved'`.
5. **Payment Integrity & Terminal State Locking:** A `/payments/{paymentId}` document can only be created when `status == 'pending'`, `ownerUid == request.auth.uid`, and the referenced `/students/$(incoming().studentRef)` exists and belongs to the requester (or requester is admin). Once `status` becomes `'approved'` or `'rejected'`, non-admins cannot modify the record.
6. **Atomic Leaderboard Projection (`/studentRanks/{studentId}`):** Creating a `/studentRanks/{studentId}` document requires atomic co-creation/existence (`existsAfter`) of `/students/{studentId}`, contains zero PII fields, and restricts updates to `ownerUid` (scores/grade/name) or `isAdmin()`.
7. **Strict Temporal & Size Integrity:** All writes enforce server `request.time` on `createdAt`/`updatedAt`, strict `keys().hasAll(...)` / `keys().hasOnly(...)` schema validation, `affectedKeys().hasOnly(...)` on every update, `isValidId(id)` regex `'^[a-zA-Z0-9_\\-]+$'`, and hard `.size()` limits on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Student Create:** Authenticated user `uid_attacker` creates `/students/99901` with `ownerUid: "uid_victim"`. -> **DENIED** (`incoming().ownerUid == request.auth.uid`).
2. **Self-Approved Subscription Escalation (Create):** User creates `/students/99902` with `subscriptionStatus: "approved"`. -> **DENIED** (`incoming().subscriptionStatus == 'none'`).
3. **Self-Approved Subscription Escalation (Update):** Owner updates `/students/11573` adding `subscriptionStatus: "approved"` alongside `freeScore`. -> **DENIED** (`affectedKeys().hasOnly(...)` & `subscriptionStatus == existing().subscriptionStatus`).
4. **Ghost / Shadow Field Injection:** Owner sends valid student update plus `isAdmin: true` or `bypassGate: true`. -> **DENIED** (`keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`).
5. **Email Spoofing (`email_verified: false`):** Attacker authenticates with unverified token carrying `email: "snavithya@gmail.com", email_verified: false` and tries to approve payment or list students. -> **DENIED** (`email_verified == true` check).
6. **Cross-Tenant PII Read (`get`):** Signed-in `uid_other` calls `getDoc(doc(db, 'students', '11573'))`. -> **DENIED** (`existing().ownerUid == request.auth.uid || isAdmin()`).
7. **Blanket Query Scraping (`list`):** Signed-in `uid_other` calls `getDocs(collection(db, 'students'))` without `where('ownerUid', '==', uid_other)`. -> **DENIED** (`resource.data.ownerUid == request.auth.uid || isAdmin()`).
8. **Orphaned / Hijacked Payment Slip:** `uid_attacker` submits `/payments/PAY-1` referencing `studentRef: "11573"` owned by `uid_victim`. -> **DENIED** (`get(/databases/.../students/$(incoming().studentRef)).data.ownerUid == request.auth.uid`).
9. **Terminal State Bypass on Payment:** Owner updates `/payments/PAY-1` after admin marked it `status: "rejected"`, changing `status: "approved"` or `note`. -> **DENIED** (`existing().status == 'pending' && incoming().status == 'pending'`).
10. **ID Poisoning / Resource Exhaustion:** Attacker writes to `/students/bad$id..with.1KB.junk` or passes `fullName` of 50,000 chars or `seenIds` array of 5,000 entries. -> **DENIED** (`isValidId`, `.size() <= ...`).
11. **Array Type Poisoning:** Attacker writes `seenIds: [12345, { evil: true }]` where `[0]` is not a string. -> **DENIED** (`data.seenIds[0] is string`).
12. **Client Timestamp Forgery / Immortal Field Mutation:** User submits `createdAt: Timestamp(1999)` or modifies `createdAt` / `refNo` on update. -> **DENIED** (`incoming().createdAt == request.time` on create; `incoming().createdAt == existing().createdAt` & `incoming().updatedAt == request.time` on update).

## 3. Red Team Conflict Report Template
- **Collection `/students/{studentId}`:** Identity Spoofing (PASS), State Shortcutting (PASS), Resource Poisoning (PASS), Value Poisoning (PASS), PII Blanket (PASS), Query Trust (PASS), Email Spoofing (PASS), Shadow Update (PASS).
- **Collection `/studentRanks/{studentId}`:** Identity Spoofing (PASS), Atomicity (PASS via `existsAfter`), Resource Poisoning (PASS), Shadow Update (PASS).
- **Collection `/payments/{paymentId}`:** Orphaned/Hijacked Parent (PASS via `exists`/`get`), Terminal State Locking (PASS), Admin-Only Approval (PASS), PII Blanket (PASS).
- **Collection `/teachers/{teacherId}` & `/admins/{adminId}`:** Privilege Escalation (PASS), Admin-Only Mutation (PASS).
