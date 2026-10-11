require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: url });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function checkRecentData() {
  try {
    const latestGpsLog = await prisma.gpsLog.findFirst({
      orderBy: { received_at: 'desc' },
    });

    const latestLocationPoint = await prisma.locationPoint.findFirst({
      orderBy: { timestamp: 'desc' },
    });

    const now = new Date();
    
    console.log('--- Database Check ---');
    if (latestGpsLog) {
      const diffGps = (now - new Date(latestGpsLog.received_at)) / 1000;
      console.log(`Latest GpsLog: ${latestGpsLog.received_at} (${diffGps.toFixed(2)} seconds ago)`);
    } else {
      console.log('No GpsLog found.');
    }

    if (latestLocationPoint) {
      const diffLoc = (now - new Date(latestLocationPoint.timestamp)) / 1000;
      console.log(`Latest LocationPoint: ${latestLocationPoint.timestamp} (${diffLoc.toFixed(2)} seconds ago)`);
    } else {
      console.log('No LocationPoint found.');
    }
    
    // Threshold: if data received in the last 60 seconds
    const threshold = 60;
    const isGpsRecent = latestGpsLog && ((now - new Date(latestGpsLog.received_at)) / 1000 < threshold);
    const isLocRecent = latestLocationPoint && ((now - new Date(latestLocationPoint.timestamp)) / 1000 < threshold);

    if (isGpsRecent || isLocRecent) {
      console.log('\nRESULT: YES (Data received recently)');
    } else {
      console.log('\nRESULT: NO (No recent data)');
    }

  } catch (error) {
    console.error('Error checking database:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkRecentData();
