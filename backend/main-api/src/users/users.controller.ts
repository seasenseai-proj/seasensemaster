import {
    Controller,
    Get,
    Post,
    Put,
    Patch,
    Delete,
    Body,
    Param,
    NotFoundException,
    HttpException,
    HttpStatus
} from '@nestjs/common';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get()
    async getAllUsers() {
        return this.usersService.findAll();
    }

    @Get('roles')
    async getRoles() {
        return this.usersService.getRoles();
    }

    @Post()
    async createUser(@Body() body: {
        email: string;
        firstName?: string;
        lastName?: string;
        password?: string;
        roleName: string;
        phoneNumber?: string;
        companyName?: string;
    }) {
        if (!body.email) {
            throw new HttpException('Email is required', HttpStatus.BAD_REQUEST);
        }
        if (!body.roleName) {
            throw new HttpException('Role is required', HttpStatus.BAD_REQUEST);
        }
        return this.usersService.createUserWithRole(body);
    }

    @Patch(':id/role')
    async updateRole(@Param('id') id: string, @Body() body: { roleName: string }) {
        if (!body.roleName) {
            throw new HttpException('Role name is required', HttpStatus.BAD_REQUEST);
        }
        return this.usersService.updateUserRole(id, body.roleName);
    }

    @Delete(':id')
    async deleteUser(@Param('id') id: string) {
        await this.usersService.deleteUser(id);
        return { success: true, message: 'User deleted successfully' };
    }

    @Get('profile')
    async getProfile() {
        const profile = await this.usersService.getProfile();
        if (!profile) throw new NotFoundException('Profile not found in database.');
        // Don't leak the password hash back to the frontend
        const { password, ...safeProfile } = profile;
        return safeProfile;
    }

    @Put('profile')
    async updateProfile(@Body() body: any) {
        const profile = await this.usersService.getProfile();
        if (!profile) throw new NotFoundException('Profile not found in database.');
        
        // Ensure no protected fields are blindly updated
        delete body.password;
        delete body.id;
        delete body.roleId;

        const updated = await this.usersService.updateProfile(profile.id, body);
        const { password, ...safeProfile } = updated;
        return safeProfile;
    }

    @Put('change-password-direct')
    async changePasswordDirect(@Body() body: any) {
        const { currentPassword, newPassword } = body;
        
        const profile = await this.usersService.getProfile();
        if (!profile) throw new NotFoundException('User profile not found');

        const bcrypt = require('bcrypt');
        const isValid = await bcrypt.compare(currentPassword, profile.password);
        if (!isValid) {
            throw new HttpException('Incorrect current password', HttpStatus.FORBIDDEN);
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await this.usersService.updateProfile(profile.id, { password: hashedPassword });

        return { success: true };
    }
}
