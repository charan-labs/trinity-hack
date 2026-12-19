import { dbExecute, ensureSchema, mapRows, recordAuditLog } from './db.js';
import { hashPassword } from './auth.js';

export async function seedProtectedDeveloper(): Promise<void> {
  await ensureSchema();

  const devName = process.env.DEV_NAME?.trim();
  const devEmail = process.env.DEV_EMAIL?.trim().toLowerCase();
  const devPassword = process.env.DEV_INITIAL_PASSWORD;

  const existingRes = devEmail
    ? await dbExecute([
        {
          sql: 'SELECT id, email, role, is_protected FROM users WHERE lower(email) = ?',
          args: [{ type: 'text', value: devEmail }],
        },
      ])
    : await dbExecute([
        `SELECT id, email, role, is_protected FROM users WHERE role = 'DEVELOPER' AND is_protected = 1 LIMIT 1`,
      ]);

  const existing = mapRows(existingRes[0])[0];
  const now = new Date().toISOString();

  if (!existing) {
    if (!devName || !devEmail || !devPassword) {
      throw new Error(
        'DEV_NAME, DEV_EMAIL, and DEV_INITIAL_PASSWORD must be set in .env when no protected DEVELOPER account exists yet.'
      );
    }
    const passwordHash = await hashPassword(devPassword);
    await dbExecute([
      {
        sql: `INSERT INTO users (name, email, password_hash, role, is_protected, status, created_at)
              VALUES (?, ?, ?, 'DEVELOPER', 1, 'ACTIVE', ?)`,
        args: [
          { type: 'text', value: devName },
          { type: 'text', value: devEmail },
          { type: 'text', value: passwordHash },
          { type: 'text', value: now },
        ],
      },
    ]);

    await recordAuditLog({
      actorEmail: devEmail,
      actorRole: 'SYSTEM',
      action: 'SEED_DEVELOPER',
      target: devEmail,
      details: 'Initialized permanent protected DEVELOPER account.',
    });
    console.log(`Seeded permanent DEVELOPER account: ${devName} (${devEmail})`);
  } else {
    if (existing.role !== 'DEVELOPER' || Number(existing.is_protected) !== 1) {
      const verifiedEmail = String(existing.email);
      await dbExecute([
        {
          sql: `UPDATE users SET role = 'DEVELOPER', is_protected = 1, status = 'ACTIVE' WHERE id = ?`,
          args: [{ type: 'integer', value: String(existing.id) }],
        },
      ]);
      await recordAuditLog({
        actorId: Number(existing.id),
        actorEmail: verifiedEmail,
        actorRole: 'SYSTEM',
        action: 'ENFORCE_DEVELOPER_PROTECTION',
        target: verifiedEmail,
        details: 'Restored DEVELOPER role and permanent protection flag.',
      });
    }
    console.log(`Verified permanent DEVELOPER account exists: ${String(existing.email)}`);
  }
}

const isMain = process.argv[1]?.endsWith('seed.js');
if (isMain) {
  seedProtectedDeveloper()
    .then(() => process.exit(0))
    .catch((err: unknown) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
