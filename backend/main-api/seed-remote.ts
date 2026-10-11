import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

async function seedRemote() {
  console.log('Starting remote seeding...');
  const remoteConnectionString = 'postgresql://sea_sense_db_user:v4LsYAmIW5UkKnMq5wOYqQOYlFZfXvy1@dpg-d7lvjfiqqhas73fjio30-a.oregon-postgres.render.com/sea_sense_db?sslmode=require';
  const remotePool = new Pool({ connectionString: remoteConnectionString });
  const remoteAdapter = new PrismaPg(remotePool);
  const prisma = new PrismaClient({ adapter: remoteAdapter as any });

  try {
    // 1. Create ADMIN role
    const adminRole = await prisma.role.upsert({
        where: { name: 'ADMIN' },
        update: {},
        create: { name: 'ADMIN' },
    });
    console.log('✅ Admin Role created');

    // 2. Create the real-time Vessel "Shaheen"
    const vessel = await prisma.vessel.upsert({
        where: { mmsi: '987654321' },
        update: {},
        create: {
            name: 'Shaheen',
            mmsi: '987654321', // Using the correct MMSI directly
            imo: 'IMO9876543',
            type: 'FISHING',
        },
    });
    console.log('✅ Vessel Shaheen created:', vessel.name);
  } catch (err) {
    console.error('Seeding failed:', err);
  } finally {
    await prisma.$disconnect();
    await remotePool.end();
  }
}

seedRemote();
