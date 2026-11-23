'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAdminStore } from '@/store/admin-store';
import {
  ShieldCheck,
  Plus,
  Search,
  Users,
  UserCheck,
  UserX,
  Clock,
  Eye,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ArrowUpDown,
  Download,
  Key,
} from 'lucide-react';
import { USER_ROLES } from '@/lib/mock-data/admin/users';
import { AdminUser } from '@/types';

export default function AdminUsersPage() {
  const {
    users,
    openUserModal,
    toggleUserStatus,
    deleteUser,
    triggerToast,
  } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest'); // 'newest', 'name-asc', 'role'

  // Delete Confirmation Modal State
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    user: AdminUser | null;
  }>({
    isOpen: false,
    user: null,
  });

  // Filtered & Sorted Users
  const filteredUsers = users
    .filter((u) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === 'ALL' || (u.status || '').toLowerCase() === statusFilter.toLowerCase();

      const matchesRole =
        roleFilter === 'ALL' || (u.role || '').toLowerCase() === roleFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesRole;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.dateAdded || 0).getTime() - new Date(a.dateAdded || 0).getTime();
      }
      if (sortBy === 'name-asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'role') {
        return a.role.localeCompare(b.role);
      }
      return 0;
    });

  // Telemetry Counts
  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.status === 'Active').length;
  const inactiveUsers = users.filter((u) => u.status === 'Inactive').length;
  const pendingUsers = users.filter((u) => u.status === 'Pending').length;
  const adminUsers = users.filter((u) => u.role === 'Super Admin' || u.role === 'Store Admin').length;
  const staffUsers = users.filter((u) => u.role !== 'Super Admin' && u.role !== 'Store Admin').length;

  const handleExportCSV = () => {
    triggerToast('Generating User Roster (.csv)...');
    setTimeout(() => {
      let csv = 'User ID,Full Name,Email,Phone,Role,Status,Last Active,Date Added\n';
      filteredUsers.forEach((u) => {
        csv += `"${u.id}","${u.name}","${u.email}","${u.phone || ''}","${u.role}","${u.status}","${u.lastActive}","${u.dateAdded}"\n`;
      });
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `velora_users_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('User roster exported successfully.');
    }, 500);
  };

  const getRoleBadge = (role: string) => {
    const found = USER_ROLES.find((r) => r.name === role);
    return found ? found.badgeColor : 'bg-surface-highest text-secondary';
  };

  const countActivePermissions = (permissions: Record<string, any> = {}) => {
    let activeModules = 0;
    Object.values(permissions).forEach((mod) => {
      if (mod.view || mod.create || mod.edit || mod.delete) {
        activeModules += 1;
      }
    });
    return activeModules;
  };

  const confirmDelete = () => {
    if (deleteDialog.user) {
      deleteUser(deleteDialog.user.id);
      setDeleteDialog({ isOpen: false, user: null });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-secondary font-semibold">
            <span className="text-gold font-serif">VELORA MAISON</span>
            <span>•</span>
            <span>ACCESS CONTROL & STORE STAFF</span>
          </div>
          <h1 className="font-serif text-[28px] md:text-[34px] font-medium text-primary mt-1 tracking-tight">
            User Management & Access Control
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage authorized dashboard administrators, store managers, roles, and granular permissions.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-lg border border-border-subtle hover:bg-white text-[13px] font-semibold text-primary flex items-center gap-1.5 bg-surface-low transition-colors shadow-2xs"
          >
            <Download className="w-4 h-4 text-secondary" />
            <span className="hidden sm:inline">Export Users (.csv)</span>
          </button>
          <button
            onClick={() => openUserModal()}
            className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4 text-gold" />
            <span>+ Add User</span>
          </button>
        </div>
      </div>

      {/* OVERVIEW STATISTIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Total Users
            </span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="font-serif text-[24px] font-semibold text-primary mt-2">
            {totalUsers}
          </div>
          <div className="text-[11px] text-tertiary mt-1">Platform accounts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Active Users
            </span>
            <UserCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-serif text-[24px] font-semibold text-emerald-800 mt-2">
            {activeUsers}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1">Full access enabled</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Inactive
            </span>
            <UserX className="w-4 h-4 text-accent-crimson" />
          </div>
          <div className="font-serif text-[24px] font-semibold text-accent-crimson mt-2">
            {inactiveUsers}
          </div>
          <div className="text-[11px] text-accent-crimson font-medium mt-1">Suspended logins</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Pending
            </span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-serif text-[24px] font-semibold text-amber-800 mt-2">
            {pendingUsers}
          </div>
          <div className="text-[11px] text-tertiary mt-1">Invitations sent</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Admins
            </span>
            <ShieldCheck className="w-4 h-4 text-gold" />
          </div>
          <div className="font-serif text-[24px] font-semibold text-primary mt-2">
            {adminUsers}
          </div>
          <div className="text-[11px] text-gold font-medium mt-1">Super & Store Admins</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Staff Members
            </span>
            <Users className="w-4 h-4 text-secondary" />
          </div>
          <div className="font-serif text-[24px] font-semibold text-primary mt-2">
            {staffUsers}
          </div>
          <div className="text-[11px] text-tertiary mt-1">Operations & Support</div>
        </div>
      </div>

      {/* FILTER TABS & SEARCH BAR */}
      <div className="space-y-3">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[13px] border-b border-border-subtle">
          {[
            { label: 'All Users', value: 'ALL', count: totalUsers },
            { label: 'Active', value: 'active', count: activeUsers },
            { label: 'Inactive', value: 'inactive', count: inactiveUsers },
            { label: 'Pending', value: 'pending', count: pendingUsers },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3.5 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 whitespace-nowrap ${
                statusFilter === tab.value
                  ? 'bg-primary text-white font-semibold shadow-xs'
                  : 'bg-white border border-border-subtle text-secondary hover:text-primary hover:bg-surface-low'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] font-semibold px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab.value
                    ? 'bg-white/20 text-white'
                    : 'bg-surface-highest text-secondary'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search, Role Filter, and Sort Controls */}
        <div className="bg-white p-3.5 rounded-xl border border-border-subtle shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, or user ID..."
              className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {/* Role Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] font-medium text-tertiary">Role:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Roles</option>
                {USER_ROLES.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Control */}
            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-tertiary" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="newest">Sort by Date Added (Newest)</option>
                <option value="name-asc">Sort by Name (A-Z)</option>
                <option value="role">Sort by Role</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* USERS TABLE */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email Address</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-center">Permissions</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Last Active</th>
                <th className="py-3 px-4">Date Added</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((u) => {
                  const permCount = countActivePermissions(u.permissions);
                  const isSuperAdmin = u.role === 'Super Admin';

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-surface-low/80 transition-colors group"
                    >
                      {/* 1. User */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt={u.name}
                              className="w-9 h-9 rounded-full object-cover shrink-0 border border-border-subtle shadow-2xs"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-primary text-white font-serif text-[12.5px] font-bold flex items-center justify-center shrink-0 shadow-2xs">
                              {u.initials}
                            </div>
                          )}
                          <div>
                            <Link
                              href={`/admin/users/${u.id}`}
                              className="font-semibold text-primary hover:text-gold transition-colors block"
                            >
                              {u.name}
                            </Link>
                            <span className="text-[11px] font-mono text-tertiary">
                              {u.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Email Address */}
                      <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                        {u.email}
                      </td>

                      {/* 3. Role */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${getRoleBadge(
                            u.role
                          )}`}
                        >
                          {isSuperAdmin && <ShieldCheck className="w-3 h-3 text-gold" />}
                          {u.role}
                        </span>
                      </td>

                      {/* 4. Permissions */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-low border border-border-subtle text-secondary inline-flex items-center gap-1"
                          title="Assigned functional modules"
                        >
                          <Key className="w-3 h-3 text-tertiary" />
                          <span>{permCount} / 13 Modules</span>
                        </span>
                      </td>

                      {/* 5. Status */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            u.status === 'Active'
                              ? 'bg-accent-green-bg text-accent-green'
                              : u.status === 'Inactive'
                              ? 'bg-accent-crimson-bg text-accent-crimson'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>

                      {/* 6. Last Active */}
                      <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                        {u.lastActive}
                      </td>

                      {/* 7. Date Added */}
                      <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                        {u.dateAdded}
                      </td>

                      {/* 8. Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/admin/users/${u.id}`}
                            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-high transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>

                          <button
                            onClick={() => openUserModal(u)}
                            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-high transition-colors"
                            title="Edit User & Permissions"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => toggleUserStatus(u.id)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              u.status === 'Active'
                                ? 'text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg'
                                : 'text-secondary hover:text-accent-green hover:bg-accent-green-bg'
                            }`}
                            title={u.status === 'Active' ? 'Deactivate User' : 'Activate User'}
                          >
                            {u.status === 'Active' ? (
                              <XCircle className="w-4 h-4" />
                            ) : (
                              <CheckCircle className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            onClick={() => setDeleteDialog({ isOpen: true, user: u })}
                            className="p-1.5 rounded-lg text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg transition-colors"
                            title="Delete User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-tertiary">
                    <p className="text-[14px]">No users match your search and filter criteria.</p>
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('ALL');
                        setRoleFilter('ALL');
                      }}
                      className="mt-2 text-[12px] font-semibold text-primary underline hover:text-gold"
                    >
                      Clear all filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DELETE CONFIRMATION MODAL */}
      {deleteDialog.isOpen && (
        <div
          onClick={() => setDeleteDialog({ isOpen: false, user: null })}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="w-12 h-12 rounded-full bg-accent-crimson-bg text-accent-crimson flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-serif text-[20px] font-medium text-primary">
                Delete User Account?
              </h3>
              <p className="text-[13px] text-secondary leading-relaxed">
                Are you sure you want to remove <strong>{deleteDialog.user?.name}</strong> (
                {deleteDialog.user?.email})? This user will immediately lose dashboard access.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteDialog({ isOpen: false, user: null })}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-5 py-2 rounded-lg bg-accent-crimson hover:bg-red-700 text-white text-[13px] font-semibold shadow-sm transition-colors"
              >
                Yes, Delete User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
