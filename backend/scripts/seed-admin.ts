import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const phone = process.env.ADMIN_SEED_PHONE;
  const name = process.env.ADMIN_SEED_NAME ?? 'Admin';

  if (!phone) throw new Error('ADMIN_SEED_PHONE is required');

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    if (existing.type !== 'admin') {
      throw new Error('ADMIN_SEED_PHONE already belongs to a non-admin user');
    }

    const admin = await prisma.adminUser.findUnique({ where: { user_id: existing.id } });
    if (admin) {
      console.log('[seed:admin] Already exists - skipped');
      return;
    }

    throw new Error('Admin user exists without admin_user profile; repair manually');
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { phone, type: 'admin', status: 'active' },
    });

    await tx.adminUser.create({
      data: {
        user_id: user.id,
        display_name: name,
        permissions: ['*'],
      },
    });

    // AuditEvent is append-only - no full phone stored.
    await tx.auditEvent.create({
      data: {
        type: 'admin.seeded',
        actor_user_id: user.id,
        target_type: 'user',
        target_id: user.id,
        payload: { phone_last4: phone.slice(-4) },
      },
    });
  });

  console.log('[seed:admin] Admin created');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
