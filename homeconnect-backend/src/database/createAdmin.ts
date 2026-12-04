import { z } from 'zod';
import { hashPassword } from '../utils/password';
import { pool } from './pool';
import { createUser, findUserByEmail, markEmailVerified } from './repositories/user.repository';

const schema = z.object({
  ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
  ADMIN_PASSWORD: z.string().min(12, 'Admin password must be at least 12 characters').max(72),
  ADMIN_NAME: z.string().trim().min(2).default('Bookora Admin'),
  ADMIN_PHONE: z.string().trim().default('08000000000'),
});

async function main(): Promise<void> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    console.error('❌ Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters). Details:');
    console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
    process.exit(1);
  }
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, ADMIN_PHONE } = parsed.data;

  if (await findUserByEmail(ADMIN_EMAIL)) {
    console.log(`ℹ️  ${ADMIN_EMAIL} already exists. Nothing changed.`);
    return;
  }

  const user = await createUser({
    email: ADMIN_EMAIL,
    passwordHash: await hashPassword(ADMIN_PASSWORD),
    fullName: ADMIN_NAME,
    phone: ADMIN_PHONE,
    role: 'admin',
  });
  await markEmailVerified(user.id);
  console.log(`✅ Admin created: ${ADMIN_EMAIL}`);
}

main()
  .catch((error: unknown) => {
    console.error('❌ Failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void pool.end());