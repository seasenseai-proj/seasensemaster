import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

async function resetRemote() {
  console.log('Starting remote reset...');
  const remoteConnectionString = 'postgresql://sea_sense_db_user:v4LsYAmIW5UkKnMq5wOYqQOYlFZfXvy1@dpg-d7lvjfiqqhas73fjio30-a.oregon-postgres.render.com/sea_sense_db?sslmode=require';
  const remotePool = new Pool({ connectionString: remoteConnectionString });
  const remoteAdapter = new PrismaPg(remotePool);
  const prisma = new PrismaClient({ adapter: remoteAdapter as any });

  try {
    // Delete in order of dependencies
    await prisma.alert.deleteMany();
    console.log('✅ Deleted Alerts');
    await prisma.locationPoint.deleteMany();
    console.log('✅ Deleted Location Points');
    await prisma.tripStatusHistory.deleteMany();
    console.log('✅ Deleted Trip Status Histories');
    await prisma.activityTimeline.deleteMany();
    console.log('✅ Deleted Activity Timelines');
    await prisma.gpsLog.deleteMany();
    console.log('✅ Deleted GPS Logs');
    await prisma.trip.deleteMany();
    console.log('✅ Deleted Trips');
    await prisma.user.deleteMany();
    console.log('✅ Deleted Users');
    await prisma.vessel.deleteMany();
    console.log('✅ Deleted Vessels');
    await prisma.role.deleteMany();
    console.log('✅ Deleted Roles');
    await prisma.zone.deleteMany();
    console.log('✅ Deleted Zones');
    
    console.log('✅ Remote Database Reset Successfully!');
  } catch (err) {
    console.error('Reset failed:', err);
  } finally {
    await prisma.$disconnect();
    await remotePool.end();
  }
}

resetRemote();
