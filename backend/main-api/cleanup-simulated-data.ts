import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

const url = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: url });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
    console.log('🔍 Searching for simulated vessels (SIM-)...');

    const simVessels = await prisma.vessel.findMany({
        where: {
            OR: [
                { name: { startsWith: 'SIM-' } },
                { mmsi: { startsWith: '999' } }
            ]
        },
        select: { id: true, name: true }
    });

    if (simVessels.length === 0) {
        console.log('✅ No simulated vessels found.');
        return;
    }

    const vesselIds = simVessels.map(v => v.id);
    console.log(`🗑️ Found ${simVessels.length} simulated vessels. Starting cleanup...`);

    // 1. Delete Location Points and Trip History through Trips
    const simTrips = await prisma.trip.findMany({
        where: { vesselId: { in: vesselIds } },
        select: { id: true }
    });
    const tripIds = simTrips.map(t => t.id);

    if (tripIds.length > 0) {
        const lpCount = await prisma.locationPoint.deleteMany({
            where: { tripId: { in: tripIds } }
        });
        console.log(`- Deleted ${lpCount.count} location points.`);

        const thCount = await prisma.tripStatusHistory.deleteMany({
            where: { tripId: { in: tripIds } }
        });
        console.log(`- Deleted ${thCount.count} trip status history records.`);

        const alertCount = await prisma.alert.deleteMany({
            where: { tripId: { in: tripIds } }
        });
        console.log(`- Deleted ${alertCount.count} alerts associated with trips.`);
    }

    // 2. Delete Alerts associated with Vessels
    const vAlertCount = await prisma.alert.deleteMany({
        where: { vesselId: { in: vesselIds } }
    });
    console.log(`- Deleted ${vAlertCount.count} alerts associated with vessels.`);

    // 3. Delete Activity Timeline
    const atCount = await prisma.activityTimeline.deleteMany({
        where: { vesselId: { in: vesselIds } }
    });
    console.log(`- Deleted ${atCount.count} activity timeline records.`);

    // 4. Delete GPS Logs
    const glCount = await prisma.gpsLog.deleteMany({
        where: { vesselId: { in: vesselIds } }
    });
    console.log(`- Deleted ${glCount.count} GPS logs.`);

    // 5. Delete Trips
    const tripCount = await prisma.trip.deleteMany({
        where: { vesselId: { in: vesselIds } }
    });
    console.log(`- Deleted ${tripCount.count} trips.`);

    // 6. Finally, delete Vessels
    const vesselCount = await prisma.vessel.deleteMany({
        where: { id: { in: vesselIds } }
    });
    console.log(`- Deleted ${vesselCount.count} vessels.`);

    console.log('✅ Cleanup complete!');
}

main()
    .catch(e => {
        console.error('❌ Error during cleanup:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
