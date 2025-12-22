import '../setup/env.js';
import { prisma } from '../setup/prisma.js';
import bcrypt from 'bcryptjs';

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: { email: 'demo@example.com', passwordHash, name: 'Demo User', subscriptionTier: 'PRO' }
  });

  await prisma.analysisHistory.create({ data: { userId: user.id, action: 'seed', metadata: JSON.stringify({ note: 'Initial seed' }) } });
  console.log('Seed complete:', { user: user.email });
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

