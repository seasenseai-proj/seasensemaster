import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) { }

    async create(data: any): Promise<User> {
        const existing = await this.prisma.user.findUnique({
            where: { email: data.email },
        });

        if (existing) {
            throw new ConflictException('Email already exists');
        }

        const hashedPassword = await bcrypt.hash(data.password, 10);
        
        return this.prisma.user.create({
            data: {
                firstName: data.firstName,
                lastName: data.lastName,
                email: data.email,
                password: hashedPassword,
                phoneNumber: data.phoneNumber,
                companyName: data.companyName,
                isVerified: data.isVerified ?? false,
                role: {
                    connectOrCreate: {
                        where: { name: data.roleName || 'User' },
                        create: { name: data.roleName || 'User' }
                    }
                }
            },
            include: { role: true },
        });
    }

    async createUserWithRole(data: {
        email: string;
        firstName?: string;
        lastName?: string;
        password?: string;
        roleName: string;
        phoneNumber?: string;
        companyName?: string;
    }) {
        const existing = await this.prisma.user.findUnique({
            where: { email: data.email },
        });

        if (existing) {
            throw new ConflictException('User with this email already exists');
        }

        const rawPassword = data.password || 'SeaSense2026!';
        const hashedPassword = await bcrypt.hash(rawPassword, 10);
        const roleName = data.roleName || 'VIEWER';

        const role = await this.prisma.role.upsert({
            where: { name: roleName },
            update: {},
            create: { name: roleName },
        });

        const user = await this.prisma.user.create({
            data: {
                email: data.email,
                firstName: data.firstName || '',
                lastName: data.lastName || '',
                password: hashedPassword,
                phoneNumber: data.phoneNumber,
                companyName: data.companyName,
                isVerified: true,
                roleId: role.id,
            },
            include: { role: true },
        });

        const { password, ...safeUser } = user;
        return safeUser;
    }

    async findByEmail(email: string) {
        return this.prisma.user.findUnique({
            where: { email },
            include: { role: true },
        });
    }

    async findById(id: string) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            include: { role: true },
        });
        if (!user) throw new NotFoundException('User not found');
        return user;
    }

    async findAll() {
        const users = await this.prisma.user.findMany({
            where: { deletedAt: null },
            include: { role: true },
            orderBy: { createdAt: 'desc' },
        });

        return users.map(({ password, ...user }) => user);
    }

    async getRoles() {
        return this.prisma.role.findMany({
            include: {
                _count: {
                    select: { users: true },
                },
            },
            orderBy: { name: 'asc' },
        });
    }

    async updateUserRole(id: string, roleName: string) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            include: { role: true },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        if (user.role.name === 'SUPERADMIN' && roleName !== 'SUPERADMIN') {
            const superadminCount = await this.prisma.user.count({
                where: {
                    role: { name: 'SUPERADMIN' },
                    deletedAt: null,
                },
            });
            if (superadminCount <= 1) {
                throw new BadRequestException('Cannot demote the sole remaining Superadmin account.');
            }
        }

        const role = await this.prisma.role.upsert({
            where: { name: roleName },
            update: {},
            create: { name: roleName },
        });

        const updated = await this.prisma.user.update({
            where: { id },
            data: { roleId: role.id },
            include: { role: true },
        });

        const { password, ...safeUser } = updated;
        return safeUser;
    }

    async deleteUser(id: string) {
        const user = await this.prisma.user.findUnique({
            where: { id },
            include: { role: true },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        if (user.role.name === 'SUPERADMIN') {
            const superadminCount = await this.prisma.user.count({
                where: {
                    role: { name: 'SUPERADMIN' },
                    deletedAt: null,
                },
            });
            if (superadminCount <= 1) {
                throw new BadRequestException('Cannot delete the sole Superadmin account.');
            }
        }

        return this.prisma.user.update({
            where: { id },
            data: { deletedAt: new Date() },
        });
    }

    async getProfile() {
        const user = await this.prisma.user.findFirst({
            where: { deletedAt: null },
            include: { role: true },
            orderBy: { createdAt: 'asc' }
        });

        if (!user) {
            throw new NotFoundException('No active users found in the system');
        }
        
        return user;
    }

    private otpStore = new Map<string, { otp: string, expires: number }>();

    setOtp(userId: string, otp: string) {
        // Valid for 10 minutes
        this.otpStore.set(userId, { otp, expires: Date.now() + 10 * 60 * 1000 });
    }

    verifyOtp(userId: string, otp: string): boolean {
        const data = this.otpStore.get(userId);
        if (!data) return false;
        if (Date.now() > data.expires) return false;
        if (data.otp === otp) {
            this.otpStore.delete(userId);
            return true;
        }
        return false;
    }

    async updateProfile(id: string, data: Partial<Prisma.UserUpdateInput>) {
        return this.prisma.user.update({
            where: { id },
            data,
            include: { role: true }
        });
    }
}
