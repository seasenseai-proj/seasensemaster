import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PrismaService.name);

    constructor() {
        const url = process.env.DATABASE_URL;
        const pool = new Pool({ connectionString: url });
        const adapter = new PrismaPg(pool);

        super({ adapter });
    }

    async onModuleInit() {
        await this.$connect();
        await this.ensureRolesAndSuperadmin();
    }

    private async ensureRolesAndSuperadmin() {
        try {
            const roles = ['SUPERADMIN', 'ADMIN', 'FLEET_MANAGER', 'DISPATCHER', 'CAPTAIN', 'VIEWER', 'User'];
            for (const name of roles) {
                await this.role.upsert({
                    where: { name },
                    update: {},
                    create: { name },
                });
            }

            const superadminRole = await this.role.findUnique({ where: { name: 'SUPERADMIN' } });
            if (!superadminRole) return;

            // Check if ANY superadmin exists
            const existingSuperadmin = await this.user.findFirst({
                where: { roleId: superadminRole.id },
            });

            if (!existingSuperadmin) {
                const email = process.env.SUPERADMIN_EMAIL || 'admin@seasense.ai';
                const rawPassword = process.env.SUPERADMIN_PASSWORD || 'AdminPassword123!';
                const hashedPassword = await bcrypt.hash(rawPassword, 10);

                await this.user.upsert({
                    where: { email },
                    update: {
                        roleId: superadminRole.id,
                        isVerified: true,
                    },
                    create: {
                        email,
                        password: hashedPassword,
                        firstName: 'System',
                        lastName: 'Superadmin',
                        isVerified: true,
                        roleId: superadminRole.id,
                    },
                });
                this.logger.log(`Default Superadmin account bootstrapped: ${email}`);
            }
        } catch (err: any) {
            this.logger.warn(`Could not ensure superadmin on startup: ${err.message}`);
        }
    }

    async onModuleDestroy() {
        await this.$disconnect();
    }
}
