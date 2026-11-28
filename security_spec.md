# Security Specification — BNS Kannada Kavanagalu

## 1. Data Invariants
1. **Draft Confidentiality**: Unpublished poems (`isPublished == false`) must NEVER be readable (`get` or `list`) by unauthenticated visitors or non-admin authenticated users.
2. **Author-Only Editorial Writes**: Only verified administrators (`request.auth.token.email_verified == true` matching bootstrapped admin email `bharathnsnirvani@gmail.com` or an existing `adminProfiles/{uid}` record with `role == 'admin'`) may create, update, or delete poems, categories, or library settings.
3. **Referential Integrity**: Every created or updated poem must reference an existing category document in `/categories/{categoryId}`.
4. **No Self-Assigned Admin Roles**: Unprivileged users cannot create or modify any `/adminProfiles/{uid}` document or escalate `role` to `'admin'`.
5. **PII Isolation**: `/adminProfiles` (author email) and `/contactMessages` (reader email & personal message) are strictly unreadable by visitors and non-admin users.
6. **Temporal & Structural Integrity**: All `createdAt` fields must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create/update; no shadow/unknown keys allowed; every string enforces `.size()` limits; all document IDs match `^[a-zA-Z0-9_\-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Draft Read**: Anonymous `get(/poems/draft-1)` where `isPublished == false` -> MUST DENY.
2. **Unfiltered Draft List Scraping**: Anonymous `list(/poems)` without `where('isPublished', '==', true)` -> MUST DENY.
3. **Self-Assigned Admin Escalation**: Non-admin user creating `/adminProfiles/{ownUid}` with `role: 'admin'` -> MUST DENY.
4. **Email Spoofing (Unverified Email)**: Signed-in user with `email == 'bharathnsnirvani@gmail.com'` and `email_verified == false` attempting poem write -> MUST DENY.
5. **Shadow Field Injection on Poem Create**: Admin creating a poem with extra ghost field `isSuperVerified: true` -> MUST DENY.
6. **Orphaned Category Reference**: Admin creating a poem with `categoryId: 'nonexistent-cat'` -> MUST DENY.
7. **Timestamp Forgery**: Admin creating a poem with backdated `createdAt` != `request.time` -> MUST DENY.
8. **Immutable Field Tampering**: Admin updating a poem while mutating `createdAt` or `ownerId` -> MUST DENY.
9. **ID Poisoning Attack**: Creating a poem with a 200-character or invalid-symbol document ID `poem/../../hack` -> MUST DENY.
10. **Oversized String Resource Exhaustion**: Submitting a contact message with a 50KB `message` string -> MUST DENY.
11. **Contact Message PII Leak**: Non-admin authenticated user reading `/contactMessages/{id}` -> MUST DENY.
12. **Forged Read Status on Contact Create**: Visitor creating a `/contactMessages/{id}` with `isRead: true` -> MUST DENY.
