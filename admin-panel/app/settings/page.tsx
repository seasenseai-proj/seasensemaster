'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useUserStore } from '@/store/useUserStore';
import { useAuthStore } from '@/store/auth.store';
import apiClient from '@/lib/api-client';
import {
    User,
    Lock,
    Building,
    Check,
    Loader2,
    Camera,
    Shield,
    Users,
    UserPlus,
    Key,
    Mail,
    Phone,
    Trash2,
    Search,
    ShieldCheck,
    Crown,
    Radio,
    Anchor,
    RefreshCw,
    X,
    CheckCircle2,
    AlertCircle
} from 'lucide-react';

interface SystemUser {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
    companyName?: string;
    isVerified: boolean;
    createdAt: string;
    role: {
        id: string;
        name: string;
    };
}

const AVAILABLE_ROLES = [
    {
        name: 'SUPERADMIN',
        label: 'Superadmin',
        icon: Crown,
        badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
        description: 'Complete system authority. Can manage users, assign roles, configure settings, and inspect all fleet telemetry.',
    },
    {
        name: 'FLEET_MANAGER',
        label: 'Fleet Manager',
        icon: ShieldCheck,
        badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
        description: 'Full operational control. Registers vessels, plans trips, manages geofences, and exports analytics reports.',
    },
    {
        name: 'DISPATCHER',
        label: 'Tactical Dispatcher',
        icon: Radio,
        badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
        description: 'Live operations room. Monitors real-time radar, handles distress/SOS alarms, and tracks weather risks.',
    },
    {
        name: 'CAPTAIN',
        label: 'Vessel Captain',
        icon: Anchor,
        badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        description: 'Vessel skipper. Broadcasts mobile GPS telemetry, updates active voyages, and triggers emergency SOS.',
    },
    {
        name: 'VIEWER',
        label: 'Viewer / Auditor',
        icon: User,
        badgeBg: 'bg-slate-100 text-slate-700 border-slate-200',
        description: 'Read-only access. Can inspect active vessel radar, marine analytics, and historical telemetry replay.',
    },
];

export default function SettingsPage() {
    const { profile, updateProfile, isLoading: isProfileLoading } = useUserStore();
    const { user: currentAuthUser } = useAuthStore();

    // Active Tab State: 'profile' | 'users'
    const [activeTab, setActiveTab] = useState<'profile' | 'users'>('profile');

    // ==========================================
    // PERSONAL & COMPANY & SECURITY FORM STATES
    // ==========================================
    const [formData, setFormData] = useState({
        firstName: '', lastName: '', email: '', phoneNumber: '', companyName: '', billingAddress: '', avatar: ''
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [savingSection, setSavingSection] = useState<'personal' | 'company' | null>(null);
    const [savedSection, setSavedSection] = useState<'personal' | 'company' | null>(null);

    const [passwordForm, setPasswordForm] = useState({ current: '', new: '', confirm: '' });
    const [isSavingPassword, setIsSavingPassword] = useState(false);
    const [passwordStatus, setPasswordStatus] = useState<{type: 'error' | 'success', msg: string} | null>(null);
    const [passwordStrength, setPasswordStrength] = useState({ length: false, upperLower: false, number: false, special: false });

    const fileInputRef = useRef<HTMLInputElement>(null);

    // ==========================================
    // USER MANAGEMENT & ROLE ASSIGNMENT STATES
    // ==========================================
    const [systemUsers, setSystemUsers] = useState<SystemUser[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState(false);
    const [userSearchQuery, setUserSearchQuery] = useState('');
    const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
    const [userActionNotice, setUserActionNotice] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

    // Modal State: Add New User
    const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
    const [isSubmittingNewUser, setIsSubmittingNewUser] = useState(false);
    const [newUserForm, setNewUserForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        roleName: 'FLEET_MANAGER',
        phoneNumber: '',
        companyName: ''
    });
    const [newUserErrors, setNewUserErrors] = useState<Record<string, string>>({});

    // Inline Role Change State
    const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

    // Load Profile
    useEffect(() => {
        if (profile) {
            setFormData({
                firstName: profile.firstName || '',
                lastName: profile.lastName || '',
                email: profile.email || '',
                phoneNumber: profile.phoneNumber || '',
                companyName: profile.companyName || '',
                billingAddress: profile.billingAddress || '',
                avatar: profile.avatar || ''
            });
            setErrors({});
        }
    }, [profile]);

    // Password strength calculation
    useEffect(() => {
        const p = passwordForm.new;
        setPasswordStrength({
            length: p.length >= 8,
            upperLower: /[a-z]/.test(p) && /[A-Z]/.test(p),
            number: /\d/.test(p),
            special: /[@$!%*?&#]/.test(p)
        });
    }, [passwordForm.new]);

    // Fetch System Users when tab becomes active
    useEffect(() => {
        if (activeTab === 'users') {
            fetchUsers();
        }
    }, [activeTab]);

    const fetchUsers = async () => {
        setIsLoadingUsers(true);
        try {
            const res = await apiClient.get('/users');
            if (Array.isArray(res.data)) {
                setSystemUsers(res.data);
            }
        } catch (err: any) {
            console.error('Failed to fetch users:', err);
            setUserActionNotice({
                type: 'error',
                msg: err.response?.data?.message || 'Failed to load user directory.'
            });
        } finally {
            setIsLoadingUsers(false);
        }
    };

    const handleInput = (key: keyof typeof formData) => (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [key]: e.target.value }));
        if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > 800 * 1024) {
            setErrors(prev => ({ ...prev, avatar: 'Image size must be less than 800KB' }));
            return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
            setFormData(prev => ({ ...prev, avatar: reader.result as string }));
            setErrors(prev => ({ ...prev, avatar: '' }));
        };
        reader.readAsDataURL(file);
    };

    const handleSaveProfile = async (section: 'personal' | 'company') => {
        const newErrors: Record<string, string> = {};
        if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
        if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
        if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Valid email is required';

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setSavingSection(section);
        try {
            await updateProfile(formData);
            setSavedSection(section);
            setTimeout(() => setSavedSection(null), 3000);
        } catch (error) {
            console.error(error);
        } finally {
            setSavingSection(null);
        }
    };

    const handleChangePassword = async () => {
        if (!passwordForm.current || !passwordForm.new || !passwordForm.confirm) {
            setPasswordStatus({ type: 'error', msg: 'All password fields are required.' });
            return;
        }
        
        const isStrong = Object.values(passwordStrength).every(Boolean);
        if (!isStrong) {
            setPasswordStatus({ type: 'error', msg: 'Please meet all strong password requirements.' });
            return;
        }

        if (passwordForm.new !== passwordForm.confirm) {
            setPasswordStatus({ type: 'error', msg: 'New passwords do not match.' });
            return;
        }

        setIsSavingPassword(true);
        setPasswordStatus(null);
        try {
            const apiURL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3005';
            const res = await fetch(`${apiURL}/users/change-password-direct`, { 
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ currentPassword: passwordForm.current, newPassword: passwordForm.new })
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.message || 'Failed to update password');
            }

            setPasswordStatus({ type: 'success', msg: 'Password successfully updated!' });
            setPasswordForm({ current: '', new: '', confirm: '' });
            setTimeout(() => setPasswordStatus(null), 4000);
        } catch (err: any) {
            setPasswordStatus({ type: 'error', msg: err.message });
        } finally {
            setIsSavingPassword(false);
        }
    };

    // ==========================================
    // ADD NEW USER & ROLE ASSIGNMENT ACTIONS
    // ==========================================
    const generateRandomPassword = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
        let pass = '';
        for (let i = 0; i < 12; i++) {
            pass += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        setNewUserForm(prev => ({ ...prev, password: pass }));
        if (newUserErrors.password) setNewUserErrors(prev => ({ ...prev, password: '' }));
    };

    const handleCreateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        const errs: Record<string, string> = {};

        if (!newUserForm.email.trim() || !/\S+@\S+\.\S+/.test(newUserForm.email)) {
            errs.email = 'Valid corporate email is required';
        }
        if (!newUserForm.firstName.trim()) {
            errs.firstName = 'First name is required';
        }
        if (!newUserForm.lastName.trim()) {
            errs.lastName = 'Last name is required';
        }
        if (!newUserForm.password || newUserForm.password.length < 8) {
            errs.password = 'Password must be at least 8 characters';
        }
        if (!newUserForm.roleName) {
            errs.roleName = 'Please select a role';
        }

        if (Object.keys(errs).length > 0) {
            setNewUserErrors(errs);
            return;
        }

        setIsSubmittingNewUser(true);
        try {
            const res = await apiClient.post('/users', newUserForm);
            const createdUser = res.data;

            setSystemUsers(prev => [createdUser, ...prev]);
            setIsAddUserModalOpen(false);
            setUserActionNotice({
                type: 'success',
                msg: `User ${createdUser.firstName || ''} ${createdUser.lastName || ''} created with role ${createdUser.role?.name}!`
            });

            // Reset form
            setNewUserForm({
                firstName: '',
                lastName: '',
                email: '',
                password: '',
                roleName: 'FLEET_MANAGER',
                phoneNumber: '',
                companyName: ''
            });
            setNewUserErrors({});
            setTimeout(() => setUserActionNotice(null), 5000);
        } catch (err: any) {
            const msg = err.response?.data?.message || 'Failed to create user.';
            setNewUserErrors({ form: Array.isArray(msg) ? msg[0] : msg });
        } finally {
            setIsSubmittingNewUser(false);
        }
    };

    const handleInlineRoleChange = async (userId: string, newRole: string) => {
        setUpdatingRoleId(userId);
        try {
            const res = await apiClient.patch(`/users/${userId}/role`, { roleName: newRole });
            const updated = res.data;

            setSystemUsers(prev => prev.map(u => u.id === userId ? { ...u, role: updated.role } : u));
            setUserActionNotice({
                type: 'success',
                msg: `Updated role for ${updated.email} to ${newRole}.`
            });
            setTimeout(() => setUserActionNotice(null), 4000);
        } catch (err: any) {
            setUserActionNotice({
                type: 'error',
                msg: err.response?.data?.message || 'Failed to update user role.'
            });
            setTimeout(() => setUserActionNotice(null), 5000);
        } finally {
            setUpdatingRoleId(null);
        }
    };

    const handleDeleteUser = async (userId: string, userEmail: string) => {
        if (!confirm(`Are you sure you want to deactivate and remove user ${userEmail}?`)) {
            return;
        }

        try {
            await apiClient.delete(`/users/${userId}`);
            setSystemUsers(prev => prev.filter(u => u.id !== userId));
            setUserActionNotice({
                type: 'success',
                msg: `User ${userEmail} was removed successfully.`
            });
            setTimeout(() => setUserActionNotice(null), 4000);
        } catch (err: any) {
            setUserActionNotice({
                type: 'error',
                msg: err.response?.data?.message || 'Failed to delete user.'
            });
            setTimeout(() => setUserActionNotice(null), 5000);
        }
    };

    // Filtered users list
    const filteredUsers = systemUsers.filter(u => {
        const matchesQuery = 
            (u.firstName?.toLowerCase() || '').includes(userSearchQuery.toLowerCase()) ||
            (u.lastName?.toLowerCase() || '').includes(userSearchQuery.toLowerCase()) ||
            u.email.toLowerCase().includes(userSearchQuery.toLowerCase());
        
        const matchesRole = selectedRoleFilter === 'ALL' || u.role?.name === selectedRoleFilter;
        return matchesQuery && matchesRole;
    });

    const initials = (formData.firstName?.[0] || '') + (formData.lastName?.[0] || '');

    if (isProfileLoading && !profile) {
        return (
            <div className="flex-1 p-8 bg-slate-50 flex items-center justify-center">
                <Loader2 size={32} className="animate-spin text-blue-500" />
            </div>
        );
    }

    return (
        <div className="flex-1 p-6 md:p-8 bg-slate-50 overflow-y-auto">
            <div className="max-w-5xl mx-auto flex flex-col gap-8 pb-12">
                
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Settings & Administration</h1>
                        <p className="text-slate-500 mt-1 font-medium text-sm">
                            Manage your personal profile, security credentials, and enterprise user role assignments.
                        </p>
                    </div>

                    {/* Navigation Tabs */}
                    <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-200 shadow-sm self-start">
                        <button
                            onClick={() => setActiveTab('profile')}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all ${
                                activeTab === 'profile'
                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                        >
                            <User size={16} />
                            <span>My Profile & Security</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('users')}
                            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all ${
                                activeTab === 'users'
                                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                        >
                            <Shield size={16} />
                            <span>User & Role Management</span>
                            {systemUsers.length > 0 && (
                                <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                                    activeTab === 'users' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                                }`}>
                                    {systemUsers.length}
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {/* Notifications Banner */}
                {userActionNotice && (
                    <div className={`p-4 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 ${
                        userActionNotice.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}>
                        <div className="flex items-center gap-3">
                            {userActionNotice.type === 'success' ? (
                                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                            ) : (
                                <AlertCircle size={18} className="text-rose-600 shrink-0" />
                            )}
                            <span>{userActionNotice.msg}</span>
                        </div>
                        <button 
                            onClick={() => setUserActionNotice(null)}
                            className="text-slate-400 hover:text-slate-600 p-1"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {/* ==================================================== */}
                {/* TAB 1: PERSONAL, COMPANY, AND SECURITY CREDENTIALS */}
                {/* ==================================================== */}
                {activeTab === 'profile' && (
                    <div className="flex flex-col gap-8">
                        {/* Public Profile Card */}
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 pb-10">
                            <div className="flex items-center gap-3 mb-8 pb-6 border-b border-slate-100">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center shrink-0">
                                    <User size={20} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">Personal Information</h2>
                                    <p className="text-[13px] text-slate-500 font-medium">Update your public identity and contact details.</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-6 mb-8">
                                <div className="w-24 h-24 rounded-2xl bg-slate-900 text-slate-100 flex items-center justify-center font-bold text-3xl shrink-0 uppercase shadow-inner overflow-hidden relative group">
                                    {formData.avatar ? (
                                        <img src={formData.avatar} className="w-full h-full object-cover" alt="Avatar popup" />
                                    ) : (
                                        initials || '??'
                                    )}
                                    <div onClick={() => fileInputRef.current?.click()} className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer backdrop-blur-sm">
                                        <Camera size={24} className="text-white" />
                                    </div>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <input type="file" ref={fileInputRef} hidden accept="image/jpeg, image/png, image/gif" onChange={handleImageUpload} />
                                    <button onClick={() => fileInputRef.current?.click()} className="px-5 py-2.5 border border-slate-200 rounded-xl text-[13px] font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer w-fit shadow-sm">
                                        Upload new picture
                                    </button>
                                    <p className="text-[12px] text-slate-400 font-medium">JPG, GIF or PNG. Max size of 800K</p>
                                    {errors.avatar && <p className="text-[12px] text-rose-500 font-bold">{errors.avatar}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="flex flex-col gap-2">
                                    <label className="text-[13px] font-bold text-slate-700">First Name</label>
                                    <input type="text" value={formData.firstName} onChange={handleInput('firstName')} className={`w-full h-12 px-4 rounded-xl border ${errors.firstName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50/50 hover:bg-white'} text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm`} />
                                    {errors.firstName && <span className="text-xs text-rose-500 font-bold -mt-1">{errors.firstName}</span>}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-[13px] font-bold text-slate-700">Last Name</label>
                                    <input type="text" value={formData.lastName} onChange={handleInput('lastName')} className={`w-full h-12 px-4 rounded-xl border ${errors.lastName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50/50 hover:bg-white'} text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm`} />
                                    {errors.lastName && <span className="text-xs text-rose-500 font-bold -mt-1">{errors.lastName}</span>}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-[13px] font-bold text-slate-700">Email Address</label>
                                    <input type="email" value={formData.email} onChange={handleInput('email')} className={`w-full h-12 px-4 rounded-xl border ${errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50/50 hover:bg-white'} text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm`} />
                                    {errors.email && <span className="text-xs text-rose-500 font-bold -mt-1">{errors.email}</span>}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-[13px] font-bold text-slate-700">Phone Number</label>
                                    <input type="tel" value={formData.phoneNumber} onChange={handleInput('phoneNumber')} placeholder="+1 (555) 000-0000" className={`w-full h-12 px-4 rounded-xl border ${errors.phoneNumber ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50/50 hover:bg-white'} text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm placeholder:text-slate-300`} />
                                </div>
                                <div className="col-span-2 mt-4 flex items-center gap-4">
                                    <button onClick={() => handleSaveProfile('personal')} disabled={savingSection === 'personal'} className="px-6 py-3 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 font-bold text-[14px] hover:bg-blue-100 transition-colors shadow-sm disabled:opacity-70 flex items-center gap-2">
                                        {savingSection === 'personal' ? <Loader2 size={18} className="animate-spin" /> : 'Save Personal Info'}
                                    </button>
                                    {savedSection === 'personal' && (
                                        <div className="flex items-center gap-2 text-emerald-600 font-bold text-[13px] fade-in animate-in">
                                            <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center"><Check size={14} /></div>
                                            Saved successfully
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Company Information Card */}
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 pb-10">
                            <div className="flex items-center gap-3 mb-8 pb-6 border-b border-slate-100">
                                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center shrink-0">
                                    <Building size={20} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">Company Details</h2>
                                    <p className="text-[13px] text-slate-500 font-medium">Manage your organizational identity for invoices and reports.</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="flex flex-col gap-2 col-span-2">
                                    <label className="text-[13px] font-bold text-slate-700">Company Name</label>
                                    <input type="text" value={formData.companyName} onChange={handleInput('companyName')} placeholder="SeaSense Fleet Operations" className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm placeholder:text-slate-300" />
                                </div>
                                <div className="flex flex-col gap-2 col-span-2">
                                    <label className="text-[13px] font-bold text-slate-700">Billing Address</label>
                                    <input type="text" value={formData.billingAddress} onChange={handleInput('billingAddress')} placeholder="Kemari Port, Karachi, Pakistan" className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm placeholder:text-slate-300" />
                                </div>
                                <div className="col-span-2 mt-4 flex items-center gap-4">
                                    <button onClick={() => handleSaveProfile('company')} disabled={savingSection === 'company'} className="px-6 py-3 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 font-bold text-[14px] hover:bg-blue-100 transition-colors shadow-sm disabled:opacity-70 flex items-center gap-2">
                                        {savingSection === 'company' ? <Loader2 size={18} className="animate-spin" /> : 'Save Company Details'}
                                    </button>
                                    {savedSection === 'company' && (
                                        <div className="flex items-center gap-2 text-emerald-600 font-bold text-[13px] fade-in animate-in">
                                            <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center"><Check size={14} /></div>
                                            Saved successfully
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Security Card */}
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 pb-10">
                            <div className="flex items-center gap-3 mb-8 pb-6 border-b border-slate-100">
                                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
                                    <Shield size={20} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">Security Credentials</h2>
                                    <p className="text-[13px] text-slate-500 font-medium">Update your account password using strong credentials.</p>
                                </div>
                            </div>

                            {passwordStatus && (
                                <div className={`mb-6 p-4 rounded-xl border text-[13px] font-bold flex items-center gap-3 fade-in animate-in ${passwordStatus.type === 'error' ? 'bg-rose-50 border-rose-100 text-rose-600' : 'bg-emerald-50 border-emerald-100 text-emerald-600'}`}>
                                    {passwordStatus.type === 'success' && <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center"><Check size={14} /></div>}
                                    {passwordStatus.msg}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-6">
                                <div className="flex flex-col gap-2 col-span-2">
                                    <label className="text-[13px] font-bold text-slate-700">Current Password</label>
                                    <input type="password" value={passwordForm.current} onChange={(e) => setPasswordForm(p => ({...p, current: e.target.value}))} placeholder="••••••••" className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm" />
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-[13px] font-bold text-slate-700">New Password</label>
                                    <input type="password" value={passwordForm.new} onChange={(e) => setPasswordForm(p => ({...p, new: e.target.value}))} placeholder="••••••••" className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm" />
                                    {passwordForm.new.length > 0 && (
                                        <div className="mt-2 flex flex-col gap-1.5 text-[12px] font-medium bg-slate-50 p-3 rounded-lg border border-slate-100">
                                            <div className={`flex items-center gap-2 transition-colors ${passwordStrength.length ? 'text-emerald-500' : 'text-slate-400'}`}>
                                                <div className={`w-3 h-3 rounded-full flex items-center justify-center border ${passwordStrength.length ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}><Check size={10} className={passwordStrength.length ? 'opacity-100' : 'opacity-0'} /></div> Minimum 8 characters
                                            </div>
                                            <div className={`flex items-center gap-2 transition-colors ${passwordStrength.upperLower ? 'text-emerald-500' : 'text-slate-400'}`}>
                                                <div className={`w-3 h-3 rounded-full flex items-center justify-center border ${passwordStrength.upperLower ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}><Check size={10} className={passwordStrength.upperLower ? 'opacity-100' : 'opacity-0'} /></div> Upper & lower case letters
                                            </div>
                                            <div className={`flex items-center gap-2 transition-colors ${passwordStrength.number ? 'text-emerald-500' : 'text-slate-400'}`}>
                                                <div className={`w-3 h-3 rounded-full flex items-center justify-center border ${passwordStrength.number ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}><Check size={10} className={passwordStrength.number ? 'opacity-100' : 'opacity-0'} /></div> At least one number
                                            </div>
                                            <div className={`flex items-center gap-2 transition-colors ${passwordStrength.special ? 'text-emerald-500' : 'text-slate-400'}`}>
                                                <div className={`w-3 h-3 rounded-full flex items-center justify-center border ${passwordStrength.special ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}><Check size={10} className={passwordStrength.special ? 'opacity-100' : 'opacity-0'} /></div> One special symbol (@$!%*?&#)
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-[13px] font-bold text-slate-700">Confirm New Password</label>
                                    <input type="password" value={passwordForm.confirm} onChange={(e) => setPasswordForm(p => ({...p, confirm: e.target.value}))} placeholder="••••••••" className={`w-full h-12 px-4 rounded-xl border ${passwordForm.confirm && passwordForm.new !== passwordForm.confirm ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50/50 hover:bg-white'} text-slate-800 text-[14px] font-medium focus:outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all shadow-sm`} />
                                </div>
                                <div className="col-span-2 mt-4">
                                    <button onClick={handleChangePassword} disabled={isSavingPassword} className="px-6 py-3 rounded-xl bg-slate-900 text-white font-bold text-[14px] hover:bg-slate-800 transition-colors shadow-sm disabled:opacity-70 flex items-center gap-2">
                                        {isSavingPassword ? <Loader2 size={18} className="animate-spin" /> : 'Update Password'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==================================================== */}
                {/* TAB 2: USER DIRECTORY & ROLE ASSIGNMENT MANAGEMENT */}
                {/* ==================================================== */}
                {activeTab === 'users' && (
                    <div className="flex flex-col gap-8">
                        {/* Action Header Card */}
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                    <Users size={24} />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-slate-900">Enterprise User Directory</h2>
                                    <p className="text-sm text-slate-500 font-medium">
                                        Provision new staff accounts, assign granular role permissions, or revoke access.
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={() => setIsAddUserModalOpen(true)}
                                className="px-6 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-blue-600/25 transition-all shrink-0 active:scale-95"
                            >
                                <UserPlus size={18} />
                                <span>Add New User</span>
                            </button>
                        </div>

                        {/* Search & Filter Bar */}
                        <div className="flex flex-col sm:flex-row gap-4">
                            <div className="flex-1 relative">
                                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={userSearchQuery}
                                    onChange={(e) => setUserSearchQuery(e.target.value)}
                                    placeholder="Search by name or email address..."
                                    className="w-full h-12 pl-11 pr-4 rounded-2xl border border-slate-200 bg-white text-slate-800 text-sm font-medium focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all shadow-sm"
                                />
                            </div>

                            <select
                                value={selectedRoleFilter}
                                onChange={(e) => setSelectedRoleFilter(e.target.value)}
                                className="h-12 px-4 rounded-2xl border border-slate-200 bg-white text-slate-700 text-sm font-bold focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 transition-all shadow-sm cursor-pointer"
                            >
                                <option value="ALL">All Roles ({systemUsers.length})</option>
                                {AVAILABLE_ROLES.map(r => (
                                    <option key={r.name} value={r.name}>{r.label}</option>
                                ))}
                            </select>

                            <button
                                onClick={fetchUsers}
                                title="Refresh Users"
                                className="h-12 w-12 rounded-2xl border border-slate-200 bg-white text-slate-600 hover:text-blue-600 flex items-center justify-center transition-colors shadow-sm shrink-0"
                            >
                                <RefreshCw size={18} className={isLoadingUsers ? 'animate-spin' : ''} />
                            </button>
                        </div>

                        {/* User List Table */}
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                            {isLoadingUsers ? (
                                <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3">
                                    <Loader2 size={32} className="animate-spin text-blue-500" />
                                    <span className="text-sm font-semibold">Loading user accounts...</span>
                                </div>
                            ) : filteredUsers.length === 0 ? (
                                <div className="py-20 flex flex-col items-center justify-center text-slate-400 gap-3 text-center px-4">
                                    <div className="w-16 h-16 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-300">
                                        <Users size={32} />
                                    </div>
                                    <h3 className="text-base font-bold text-slate-700">No users found</h3>
                                    <p className="text-sm text-slate-400 max-w-sm">
                                        {userSearchQuery || selectedRoleFilter !== 'ALL'
                                            ? 'No accounts match your search filters.'
                                            : 'No team members registered yet. Click "Add New User" to assign the first role.'}
                                    </p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-100 bg-slate-50/60 text-[12px] font-bold uppercase tracking-wider text-slate-400">
                                                <th className="py-4 px-6">User</th>
                                                <th className="py-4 px-6">Current Role</th>
                                                <th className="py-4 px-6">Verification</th>
                                                <th className="py-4 px-6">Created On</th>
                                                <th className="py-4 px-6 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredUsers.map((u) => {
                                                const userInitials = ((u.firstName?.[0] || '') + (u.lastName?.[0] || '')) || u.email.substring(0, 2).toUpperCase();
                                                const currentRoleObj = AVAILABLE_ROLES.find(r => r.name === u.role?.name) || {
                                                    label: u.role?.name || 'User',
                                                    badgeBg: 'bg-slate-100 text-slate-700 border-slate-200'
                                                };

                                                return (
                                                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors group">
                                                        {/* User Details */}
                                                        <td className="py-4 px-6">
                                                            <div className="flex items-center gap-3.5">
                                                                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm shrink-0">
                                                                    {userInitials}
                                                                </div>
                                                                <div>
                                                                    <div className="text-sm font-bold text-slate-900">
                                                                        {u.firstName || u.lastName ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : 'Unnamed User'}
                                                                    </div>
                                                                    <div className="text-xs text-slate-400 font-medium">{u.email}</div>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        {/* Role Dropdown / Badge */}
                                                        <td className="py-4 px-6">
                                                            <div className="flex items-center gap-2">
                                                                <select
                                                                    value={u.role?.name || 'VIEWER'}
                                                                    disabled={updatingRoleId === u.id}
                                                                    onChange={(e) => handleInlineRoleChange(u.id, e.target.value)}
                                                                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border focus:outline-none transition-all cursor-pointer shadow-sm ${currentRoleObj.badgeBg}`}
                                                                >
                                                                    {AVAILABLE_ROLES.map(r => (
                                                                        <option key={r.name} value={r.name}>
                                                                            {r.label}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                                {updatingRoleId === u.id && (
                                                                    <Loader2 size={14} className="animate-spin text-blue-500" />
                                                                )}
                                                            </div>
                                                        </td>

                                                        {/* Verification Status */}
                                                        <td className="py-4 px-6">
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                                Active
                                                            </span>
                                                        </td>

                                                        {/* Created At */}
                                                        <td className="py-4 px-6 text-xs text-slate-500 font-medium">
                                                            {new Date(u.createdAt).toLocaleDateString(undefined, {
                                                                year: 'numeric',
                                                                month: 'short',
                                                                day: 'numeric'
                                                            })}
                                                        </td>

                                                        {/* Delete / Remove Action */}
                                                        <td className="py-4 px-6 text-right">
                                                            <button
                                                                onClick={() => handleDeleteUser(u.id, u.email)}
                                                                disabled={u.role?.name === 'SUPERADMIN' && systemUsers.filter(x => x.role?.name === 'SUPERADMIN').length <= 1}
                                                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-30 disabled:hover:text-slate-400 disabled:hover:bg-transparent"
                                                                title={u.role?.name === 'SUPERADMIN' && systemUsers.filter(x => x.role?.name === 'SUPERADMIN').length <= 1 ? "Cannot delete the sole superadmin" : "Remove User"}
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

            </div>

            {/* ==================================================== */}
            {/* MULTI-CHOICE MODAL: ADD NEW USER & ASSIGN ROLE      */}
            {/* ==================================================== */}
            {isAddUserModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
                    <div 
                        className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8 max-h-[90vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="p-6 sm:p-7 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <UserPlus size={20} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-slate-900">Create User & Assign Role</h3>
                                    <p className="text-xs text-slate-500 font-medium">Provision enterprise credentials and access tier</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsAddUserModalOpen(false)}
                                className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Body Form */}
                        <form onSubmit={handleCreateUser} className="p-6 sm:p-8 overflow-y-auto flex-1 flex flex-col gap-6">
                            {newUserErrors.form && (
                                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-center gap-2">
                                    <AlertCircle size={16} />
                                    <span>{newUserErrors.form}</span>
                                </div>
                            )}

                            {/* Name Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">First Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={newUserForm.firstName}
                                        onChange={(e) => setNewUserForm(prev => ({ ...prev, firstName: e.target.value }))}
                                        placeholder="e.g. Tariq"
                                        className={`w-full h-11 px-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all ${
                                            newUserErrors.firstName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50 hover:bg-white focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50'
                                        }`}
                                    />
                                    {newUserErrors.firstName && <span className="text-xs text-rose-500 font-semibold">{newUserErrors.firstName}</span>}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Last Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={newUserForm.lastName}
                                        onChange={(e) => setNewUserForm(prev => ({ ...prev, lastName: e.target.value }))}
                                        placeholder="e.g. Mahmood"
                                        className={`w-full h-11 px-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all ${
                                            newUserErrors.lastName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50 hover:bg-white focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50'
                                        }`}
                                    />
                                    {newUserErrors.lastName && <span className="text-xs text-rose-500 font-semibold">{newUserErrors.lastName}</span>}
                                </div>
                            </div>

                            {/* Email & Phone */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Work Email Address</label>
                                    <div className="relative">
                                        <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="email"
                                            required
                                            value={newUserForm.email}
                                            onChange={(e) => setNewUserForm(prev => ({ ...prev, email: e.target.value }))}
                                            placeholder="tariq@seasense.ai"
                                            className={`w-full h-11 pl-10 pr-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all ${
                                                newUserErrors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50 hover:bg-white focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50'
                                            }`}
                                        />
                                    </div>
                                    {newUserErrors.email && <span className="text-xs text-rose-500 font-semibold">{newUserErrors.email}</span>}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Phone (Optional)</label>
                                    <div className="relative">
                                        <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="tel"
                                            value={newUserForm.phoneNumber}
                                            onChange={(e) => setNewUserForm(prev => ({ ...prev, phoneNumber: e.target.value }))}
                                            placeholder="+92 300 1234567"
                                            className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50 text-sm font-medium focus:outline-none transition-all"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Temporary Password with Generator */}
                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Initial Password</label>
                                    <button
                                        type="button"
                                        onClick={generateRandomPassword}
                                        className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                                    >
                                        <Key size={13} />
                                        <span>Generate Strong Password</span>
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    required
                                    value={newUserForm.password}
                                    onChange={(e) => setNewUserForm(prev => ({ ...prev, password: e.target.value }))}
                                    placeholder="Enter or generate temporary password..."
                                    className={`w-full h-11 px-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all font-mono ${
                                        newUserErrors.password ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 bg-slate-50 hover:bg-white focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-50'
                                    }`}
                                />
                                {newUserErrors.password && <span className="text-xs text-rose-500 font-semibold">{newUserErrors.password}</span>}
                            </div>

                            {/* MULTI-CHOICE ROLE SELECTION CARDS */}
                            <div className="flex flex-col gap-2.5">
                                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                    Assign Access Role (Multi-Choice)
                                </label>
                                <div className="grid grid-cols-1 gap-2.5">
                                    {AVAILABLE_ROLES.map((role) => {
                                        const isSelected = newUserForm.roleName === role.name;
                                        const RoleIcon = role.icon;

                                        return (
                                            <div
                                                key={role.name}
                                                onClick={() => setNewUserForm(prev => ({ ...prev, roleName: role.name }))}
                                                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                                                    isSelected
                                                        ? 'border-blue-500 bg-blue-50/50 shadow-sm ring-2 ring-blue-500/20'
                                                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                                                }`}
                                            >
                                                <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                                    isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
                                                }`}>
                                                    {isSelected && <div className="w-2 h-2 rounded-full bg-white"></div>}
                                                </div>

                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <RoleIcon size={16} className={isSelected ? 'text-blue-600' : 'text-slate-500'} />
                                                        <span className="text-sm font-bold text-slate-900">{role.label}</span>
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${role.badgeBg}`}>
                                                            {role.name}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 leading-relaxed font-medium">
                                                        {role.description}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Submit & Cancel Buttons */}
                            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsAddUserModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingNewUser}
                                    className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/25 transition-all disabled:opacity-70 flex items-center gap-2"
                                >
                                    {isSubmittingNewUser ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            <span>Provisioning...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Check size={16} />
                                            <span>Create & Assign User</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
}
