import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter: adapter as any });

async function main() {
    console.log('Seeding database...');
    
    // 1. Create System Roles
    const roles = ['SUPERADMIN', 'ADMIN', 'FLEET_MANAGER', 'DISPATCHER', 'CAPTAIN', 'VIEWER', 'User'];
    for (const roleName of roles) {
        await prisma.role.upsert({
            where: { name: roleName },
            update: {},
            create: { name: roleName },
        });
    }
    console.log('✅ System Roles seeded successfully');

    // 2. Create Superadmin User
    const bcrypt = await import('bcrypt');
    const superadminEmail = process.env.SUPERADMIN_EMAIL || 'admin@seasense.ai';
    const rawPassword = process.env.SUPERADMIN_PASSWORD || 'AdminPassword123!';
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const superadminRole = await prisma.role.findUnique({ where: { name: 'SUPERADMIN' } });

    if (superadminRole) {
        const superadmin = await prisma.user.upsert({
            where: { email: superadminEmail },
            update: {
                roleId: superadminRole.id,
                isVerified: true,
            },
            create: {
                email: superadminEmail,
                password: hashedPassword,
                firstName: 'System',
                lastName: 'Superadmin',
                isVerified: true,
                roleId: superadminRole.id,
            },
        });
        console.log(`✅ Superadmin Account created: ${superadmin.email} (Role: SUPERADMIN)`);
    }

    // 3. Create the real-time Vessel "Shaheen"
    const vessel = await prisma.vessel.upsert({
        where: { mmsi: '987654321' },
        update: {},
        create: {
            name: 'Shaheen',
            mmsi: '987654321',
            imo: 'IMO9876543',
            type: 'FISHING',
        },
    });
    console.log('✅ Vessel Shaheen created:', vessel.name);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
        await pool.end();
    });
