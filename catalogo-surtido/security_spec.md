# Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every `Product` in `/products/{productId}` and `Category` in `/categories/{categoryId}` MUST have `ownerId == request.auth.uid`.
2. **Verified Email Mandate**: All create, update, and delete operations require `request.auth.token.email_verified == true`.
3. **Format & Category Integrity**: A product cannot be registered without a non-empty `category` (1–60 chars), a positive `volumeAmount` (`> 0 && <= 100000`), a valid `volumeUnit` (`ml`, `cl`, `L`, `g`, `kg`, `ud`), and a non-empty `formatLabel` (1–32 chars).
4. **Immutability & Temporal Integrity**: `ownerId` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) MUST equal `request.time`.
5. **Shadow-Key & Exhaustion Protection**: Exact key checks (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update) and explicit `.size()` bounds on every string prevent shadow fields and payload exhaustion.
6. **Zero Unauthenticated / Cross-User Reads**: Both `get` and `list` verify `resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Create product with `request.auth == null`. -> `PERMISSION_DENIED`
2. **Unverified Email Write**: Create product where `email_verified: false`. -> `PERMISSION_DENIED`
3. **Identity Spoofing**: Create product with `ownerId: "victim-uid"` while signed in as `"attacker-uid"`. -> `PERMISSION_DENIED`
4. **Shadow / Ghost Field Injection**: Create product with extra `"isAdmin": true` or `"discountOverride": 99`. -> `PERMISSION_DENIED`
5. **Missing Format / Volume**: Create product omitting `volumeAmount`, `volumeUnit`, or `formatLabel`. -> `PERMISSION_DENIED`
6. **Missing Category**: Create product with `category: ""`. -> `PERMISSION_DENIED`
7. **Invalid Volume Unit**: Create product with `volumeUnit: "gallons"`. -> `PERMISSION_DENIED`
8. **Negative Volume / Price / Stock**: Create product with `volumeAmount: -33` or `stock: -1` or `price: -5`. -> `PERMISSION_DENIED`
9. **Resource Poisoning via Oversized ID**: Create product at `/products/${"a".repeat(200)}`. -> `PERMISSION_DENIED`
10. **Client Timestamp Forgery**: Create product with `createdAt` set to a past client date instead of `request.time`. -> `PERMISSION_DENIED`
11. **Cross-User Update / Delete**: Update or delete another user's product document. -> `PERMISSION_DENIED`
12. **Owner Reassignment on Update**: Update product attempting to change `ownerId` or `createdAt`. -> `PERMISSION_DENIED`
