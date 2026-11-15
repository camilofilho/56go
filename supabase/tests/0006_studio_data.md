# Check for migration 0008 (studio data)

Run on 2026-11-15 against project `56go` through the SQL connector, inside a transaction that was rolled back
(0 users and 0 rows left). It raised nothing, which means all of these held:

- the owner inserts, reads and updates their own row;
- an account cannot write a row for another account;
- data that is not a JSON object, or is larger than 4 MB, is refused;
- another customer sees 0 rows and changes 0 rows; nobody can delete;
- an administrator sees 0 rows of a customer's studio data;
- a suspended account sees 0 rows.

To repeat it, create three test users (two customers, one admin) inside `begin; … rollback;`, switch identity with
`set local role authenticated` and `request.jwt.claims`, and assert the points above.
