'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useAdminStore } from '@/store/admin-store';
import {
  ShieldCheck,
  Plus,
  Search,
  Users,
  UserCheck,
  UserX,
  Eye,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ArrowUpDown,
  Download,
  Key,
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { PERMISSION_MODULES } from '@/lib/mock-data/admin/users';
import { User, UserRoleDefinition, RolePermissionMap } from '@/types';

type MainTab = 'users' | 'roles';
const PAGE_SIZE = 5;

export default function AdminUsersPage() {
  const {
    users,
    roles,
    currentAdminUserId,
    openUserModal,
    openRoleModal,
    toggleUserStatus,
    deleteUser,
    deleteRole,
    triggerToast,
  } = useAdminStore();

  const [mainTab, setMainTab] = useState<MainTab>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);

  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    user: User | null;
  }>({ isOpen: false, user: null });

  const [deactivateDialog, setDeactivateDialog] = useState<{
    isOpen: boolean;
    user: User | null;
  }>({ isOpen: false, user: null });

  const [deleteRoleDialog, setDeleteRoleDialog] = useState<{
    isOpen: boolean;
    role: UserRoleDefinition | null;
  }>({ isOpen: false, role: null });

  const [roleError, setRoleError] = useState<string | null>(null);

  // Filtered & Sorted Users
  const filteredUsers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return users
      .filter((u) => {
        const matchesSearch =
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q);

        const matchesStatus =
          statusFilter === 'ALL' ||
          (u.status || 'Active').toLowerCase() === statusFilter.toLowerCase();

        const matchesRole =
          roleFilter === 'ALL' || (u.role || '').toLowerCase() === roleFilter.toLowerCase();

        return matchesSearch && matchesStatus && matchesRole;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.dateAdded || 0).getTime() - new Date(a.dateAdded || 0).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.dateAdded || 0).getTime() - new Date(b.dateAdded || 0).getTime();
        }
        if (sortBy === 'name-asc') {
          return a.name.localeCompare(b.name);
        }
        if (sortBy === 'name-desc') {
          return b.name.localeCompare(a.name);
        }
        if (sortBy === 'role') {
          return a.role.localeCompare(b.role);
        }
        return 0;
      });
  }, [users, searchQuery, statusFilter, roleFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  // Summary Metrics
  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.status === 'Active').length;
  const inactiveUsers = users.filter((u) => u.status === 'Inactive').length;
  const totalRoles = roles.length;

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'ALL' || roleFilter !== 'ALL';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setRoleFilter('ALL');
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    let csv = 'User ID,Full Name,Email,Phone,Role,Status,Last Active,Date Added\n';
    filteredUsers.forEach((u) => {
      csv += `"${u.id}","${u.name}","${u.email}","${u.phone || ''}","${u.role}","${u.status || 'Active'}","${u.lastActive || ''}","${u.dateAdded || ''}"\n`;
    });
    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `velora_users_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    triggerToast('User roster exported (.csv).');
  };

  const getRoleBadge = (roleName: string) => {
    const found = roles.find((r) => r.name === roleName);
    return found ? found.badgeColor : 'bg-surface-highest text-secondary';
  };

  const countActiveModules = (permissions: RolePermissionMap = {}) => {
    return PERMISSION_MODULES.filter((mod) => {
      const p = permissions[mod.id];
      return p && (p.view || p.create || p.edit || p.delete);
    }).length;
  };

  const getEnabledModuleLabels = (permissions: RolePermissionMap = {}) => {
    return PERMISSION_MODULES.filter((mod) => {
      const p = permissions[mod.id];
      return p && (p.view || p.create || p.edit || p.delete);
    }).map((mod) => mod.label);
  };

  const handleStatusClick = (user: User) => {
    if (user.id === currentAdminUserId) return;
    if (user.status === 'Active') {
      setDeactivateDialog({ isOpen: true, user });
    } else {
      toggleUserStatus(user.id);
    }
  };

  const confirmDeactivate = () => {
    if (deactivateDialog.user) {
      toggleUserStatus(deactivateDialog.user.id);
      setDeactivateDialog({ isOpen: false, user: null });
    }
  };

  const confirmDelete = () => {
    if (deleteDialog.user) {
      deleteUser(deleteDialog.user.id);
      setDeleteDialog({ isOpen: false, user: null });
    }
  };

  const confirmDeleteRole = async () => {
    if (deleteRoleDialog.role) {
      const res = await deleteRole(deleteRoleDialog.role.id);
      if (!res.ok && res.error) {
        setRoleError(res.error);
      } else {
        setRoleError(null);
      }
      setDeleteRoleDialog({ isOpen: false, role: null });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-secondary font-semibold">
            <span className="text-gold font-serif">VELORA ADMIN</span>
            <span>•</span>
            <span>USERS &amp; ROLE PERMISSIONS</span>
          </div>
          <h1 className="font-serif text-[28px] md:text-[34px] font-medium text-primary mt-1 tracking-tight">
            Users &amp; Role Permissions
          </h1>
          <p className="text-[13.5px] text-secondary mt-0.5">
            Manage dashboard accounts, assign roles, and configure module-level permissions (frontend demonstration).
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          {mainTab === 'users' ? (
            <>
              <button
                type="button"
                onClick={handleExportCSV}
                className="px-3.5 py-2 rounded-lg border border-border-subtle hover:bg-white text-[13px] font-semibold text-primary flex items-center gap-1.5 bg-surface-low transition-colors shadow-2xs"
              >
                <Download className="w-4 h-4 text-secondary" />
                <span className="hidden sm:inline">Export Users (.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => openUserModal()}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4 text-gold" />
                <span>Add User</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openRoleModal()}
              className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4 text-gold" />
              <span>Create Role</span>
            </button>
          )}
        </div>
      </div>

      {/* OVERVIEW STATISTIC CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Total Users
            </span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div className="font-serif text-[26px] font-semibold text-primary mt-2">
            {totalUsers}
          </div>
          <div className="text-[11px] text-tertiary mt-1">Dashboard accounts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Active Users
            </span>
            <UserCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-serif text-[26px] font-semibold text-emerald-800 mt-2">
            {activeUsers}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1">Enabled accounts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Inactive Users
            </span>
            <UserX className="w-4 h-4 text-accent-crimson" />
          </div>
          <div className="font-serif text-[26px] font-semibold text-accent-crimson mt-2">
            {inactiveUsers}
          </div>
          <div className="text-[11px] text-accent-crimson font-medium mt-1">Deactivated accounts</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-border-subtle shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-secondary">
            <span className="text-[11px] font-bold uppercase tracking-wider text-tertiary">
              Total Roles
            </span>
            <ShieldCheck className="w-4 h-4 text-gold" />
          </div>
          <div className="font-serif text-[26px] font-semibold text-primary mt-2">
            {totalRoles}
          </div>
          <div className="text-[11px] text-gold font-medium mt-1">Configured access roles</div>
        </div>
      </div>

      {/* SECTION TABS: USERS vs ROLES & PERMISSIONS */}
      <div className="flex items-center gap-2 border-b border-border-subtle">
        <button
          type="button"
          onClick={() => setMainTab('users')}
          className={`px-4 py-2.5 text-[13.5px] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            mainTab === 'users'
              ? 'border-primary text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Dashboard Users ({totalUsers})</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('roles')}
          className={`px-4 py-2.5 text-[13.5px] font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            mainTab === 'roles'
              ? 'border-primary text-primary'
              : 'border-transparent text-secondary hover:text-primary'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Roles &amp; Permissions ({totalRoles})</span>
        </button>
      </div>

      {mainTab === 'users' ? (
        <>
          {/* FILTER TABS & SEARCH BAR */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[13px]">
              {[
                { label: 'All Users', value: 'ALL', count: totalUsers },
                { label: 'Active', value: 'active', count: activeUsers },
                { label: 'Inactive', value: 'inactive', count: inactiveUsers },
              ].map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.value);
                    setCurrentPage(1);
                  }}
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

            <div className="bg-white p-3.5 rounded-xl border border-border-subtle shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by name, email, or user ID..."
                  className="w-full pl-9 pr-3 py-1.5 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12px] font-medium text-tertiary">Role:</span>
                  <select
                    aria-label="Filter by role"
                    value={roleFilter}
                    onChange={(e) => {
                      setRoleFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white focus:outline-none cursor-pointer"
                  >
                    <option value="ALL">All Roles</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5 text-tertiary" />
                  <select
                    aria-label="Sort users"
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="text-[12.5px] border border-border-subtle rounded-lg px-2.5 py-1.5 bg-surface-low text-primary focus:bg-white focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Date Added (Newest)</option>
                    <option value="oldest">Date Added (Oldest)</option>
                    <option value="name-asc">Name (A-Z)</option>
                    <option value="name-desc">Name (Z-A)</option>
                    <option value="role">Role</option>
                  </select>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-[12px] font-semibold text-primary underline hover:text-gold"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* USERS TABLE */}
          <div className="bg-white rounded-xl border border-border-subtle shadow-sm overflow-hidden">
            {users.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-2">
                <Users className="w-10 h-10 text-tertiary mx-auto" />
                <h3 className="text-[15px] font-semibold text-primary">No users available</h3>
                <p className="text-[13px] text-secondary">
                  Add a dashboard user to get started.
                </p>
                <button
                  type="button"
                  onClick={() => openUserModal()}
                  className="mt-2 px-4 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold"
                >
                  Add User
                </button>
              </div>
            ) : (
              <>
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
                      {paginatedUsers.length > 0 ? (
                        paginatedUsers.map((u) => {
                          const permCount = countActiveModules(u.permissions);
                          const isCurrentAdmin = u.id === currentAdminUserId;

                          return (
                            <tr
                              key={u.id}
                              className="hover:bg-surface-low/80 transition-colors group"
                            >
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
                                      {u.initials || u.name.slice(0, 2).toUpperCase()}
                                    </div>
                                  )}
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <Link
                                        href={`/admin/users/${u.id}`}
                                        className="font-semibold text-primary hover:text-gold transition-colors"
                                      >
                                        {u.name}
                                      </Link>
                                      {isCurrentAdmin && (
                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gold-light text-gold border border-gold-border">
                                          You
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[11px] font-mono text-tertiary">
                                      {u.id}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-secondary whitespace-nowrap">
                                {u.email}
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${getRoleBadge(
                                    u.role
                                  )}`}
                                >
                                  {u.role === 'Super Admin' && (
                                    <ShieldCheck className="w-3 h-3 text-gold" />
                                  )}
                                  {u.role}
                                </span>
                              </td>

                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-surface-low border border-border-subtle text-secondary inline-flex items-center gap-1">
                                  <Key className="w-3 h-3 text-tertiary" />
                                  <span>
                                    {permCount} / {PERMISSION_MODULES.length} Modules
                                  </span>
                                </span>
                              </td>

                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                    u.status === 'Active'
                                      ? 'bg-accent-green-bg text-accent-green'
                                      : 'bg-accent-crimson-bg text-accent-crimson'
                                  }`}
                                >
                                  {u.status || 'Active'}
                                </span>
                              </td>

                              <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                                {u.lastActive || '—'}
                              </td>

                              <td className="py-3.5 px-4 text-tertiary text-[12px] whitespace-nowrap">
                                {u.dateAdded || '—'}
                              </td>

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
                                    type="button"
                                    onClick={() => openUserModal(u)}
                                    className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-high transition-colors"
                                    title="Edit User & Permissions"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isCurrentAdmin}
                                    onClick={() => handleStatusClick(u)}
                                    className={`p-1.5 rounded-lg transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                                      u.status === 'Active'
                                        ? 'text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg'
                                        : 'text-secondary hover:text-accent-green hover:bg-accent-green-bg'
                                    }`}
                                    title={
                                      isCurrentAdmin
                                        ? 'Current signed-in administrator cannot be deactivated'
                                        : u.status === 'Active'
                                        ? 'Deactivate User'
                                        : 'Activate User'
                                    }
                                  >
                                    {u.status === 'Active' ? (
                                      <XCircle className="w-4 h-4" />
                                    ) : (
                                      <CheckCircle className="w-4 h-4" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isCurrentAdmin}
                                    onClick={() => setDeleteDialog({ isOpen: true, user: u })}
                                    className="p-1.5 rounded-lg text-secondary hover:text-accent-crimson hover:bg-accent-crimson-bg transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                                    title={
                                      isCurrentAdmin
                                        ? 'Current signed-in administrator cannot be deleted'
                                        : 'Delete User'
                                    }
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
                              type="button"
                              onClick={clearFilters}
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

                {/* Pagination */}
                {filteredUsers.length > 0 && (
                  <div className="px-5 py-3.5 border-t border-border-subtle bg-surface-lowest flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-secondary">
                    <span>
                      Showing{' '}
                      <strong className="text-primary">
                        {(safePage - 1) * PAGE_SIZE + 1}
                      </strong>
                      –
                      <strong className="text-primary">
                        {Math.min(safePage * PAGE_SIZE, filteredUsers.length)}
                      </strong>{' '}
                      of <strong className="text-primary">{filteredUsers.length}</strong> users
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-subtle bg-white text-primary disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-low"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Prev
                      </button>
                      <span className="px-2.5 font-medium text-primary">
                        Page {safePage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border-subtle bg-white text-primary disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-low"
                      >
                        Next
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      ) : (
        /* ROLES & PERMISSIONS TAB */
        <div className="space-y-4">
          {roleError && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-[13px] text-red-800 flex items-center justify-between gap-3">
              <span>{roleError}</span>
              <button
                type="button"
                onClick={() => setRoleError(null)}
                className="text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {roles.length === 0 ? (
            <div className="bg-white rounded-xl border border-border-subtle p-12 text-center space-y-2">
              <ShieldCheck className="w-10 h-10 text-tertiary mx-auto" />
              <h3 className="text-[15px] font-semibold text-primary">No roles configured</h3>
              <p className="text-[13px] text-secondary">
                Create a role to define module permissions for dashboard users.
              </p>
              <button
                type="button"
                onClick={() => openRoleModal()}
                className="mt-2 px-4 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold"
              >
                Create Role
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roles.map((role) => {
                const assignedCount = users.filter((u) => u.role === role.name).length;
                const enabledLabels = getEnabledModuleLabels(role.permissions);
                const canDelete = !role.isSystem && assignedCount === 0;

                return (
                  <div
                    key={role.id}
                    className="bg-white rounded-xl border border-border-subtle p-5 shadow-2xs flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11.5px] font-bold px-2.5 py-0.5 rounded-full ${role.badgeColor}`}
                          >
                            {role.name}
                          </span>
                          {role.isSystem && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded bg-surface-low border border-border-subtle text-tertiary">
                              <Lock className="w-3 h-3" />
                              System Role
                            </span>
                          )}
                        </div>
                        <span className="text-[12px] font-semibold text-primary whitespace-nowrap">
                          {assignedCount === 0
                            ? 'No users assigned'
                            : `${assignedCount} ${assignedCount === 1 ? 'user' : 'users'}`}
                        </span>
                      </div>

                      <p className="text-[13px] text-secondary leading-relaxed">
                        {role.description}
                      </p>

                      <div className="pt-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-tertiary mb-1.5">
                          Permissions ({enabledLabels.length} / {PERMISSION_MODULES.length} Modules)
                        </div>
                        {enabledLabels.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {enabledLabels.slice(0, 6).map((label) => (
                              <span
                                key={label}
                                className="text-[11px] px-2 py-0.5 rounded bg-surface-low border border-border-subtle text-primary"
                              >
                                {label}
                              </span>
                            ))}
                            {enabledLabels.length > 6 && (
                              <span className="text-[11px] px-2 py-0.5 rounded bg-surface-low text-tertiary">
                                +{enabledLabels.length - 6} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="text-[12px] text-tertiary italic">No permissions selected</p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openRoleModal(role)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-subtle bg-white hover:bg-surface-low text-[12.5px] font-semibold text-primary transition-colors"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit Role &amp; Permissions</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!canDelete) {
                            setRoleError(
                              role.isSystem
                                ? `"${role.name}" is an essential system role and cannot be deleted.`
                                : `Cannot delete "${role.name}" while ${assignedCount} user${assignedCount === 1 ? ' is' : 's are'} assigned to it. Reassign those users first.`
                            );
                            return;
                          }
                          setRoleError(null);
                          setDeleteRoleDialog({ isOpen: true, role });
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                          canDelete
                            ? 'text-accent-crimson hover:bg-accent-crimson-bg'
                            : 'text-tertiary hover:bg-surface-low cursor-not-allowed'
                        }`}
                        title={
                          role.isSystem
                            ? 'Essential system role cannot be deleted'
                            : assignedCount > 0
                            ? 'Reassign users before deleting this role'
                            : 'Delete custom role'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DEACTIVATE USER CONFIRMATION MODAL */}
      {deactivateDialog.isOpen && deactivateDialog.user && (
        <div
          onClick={() => setDeactivateDialog({ isOpen: false, user: null })}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-serif text-[20px] font-medium text-primary">
                Deactivate User Account?
              </h3>
              <p className="text-[13px] text-secondary leading-relaxed">
                Deactivating <strong>{deactivateDialog.user.name}</strong> ({deactivateDialog.user.email}) will mark their status as Inactive in the frontend store.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeactivateDialog({ isOpen: false, user: null })}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeactivate}
                className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-semibold"
              >
                Confirm Deactivate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE USER CONFIRMATION MODAL */}
      {deleteDialog.isOpen && (
        <div
          onClick={() => setDeleteDialog({ isOpen: false, user: null })}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4"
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
                {deleteDialog.user?.email})?
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteDialog({ isOpen: false, user: null })}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-5 py-2 rounded-lg bg-accent-crimson hover:bg-red-700 text-white text-[13px] font-semibold"
              >
                Yes, Delete User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ROLE CONFIRMATION MODAL */}
      {deleteRoleDialog.isOpen && deleteRoleDialog.role && (
        <div
          onClick={() => setDeleteRoleDialog({ isOpen: false, role: null })}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-accent-crimson-bg text-accent-crimson flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-serif text-[20px] font-medium text-primary">
                Delete Custom Role?
              </h3>
              <p className="text-[13px] text-secondary leading-relaxed">
                Are you sure you want to delete the custom role{' '}
                <strong>{deleteRoleDialog.role.name}</strong>?
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteRoleDialog({ isOpen: false, role: null })}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRole}
                className="px-5 py-2 rounded-lg bg-accent-crimson hover:bg-red-700 text-white text-[13px] font-semibold"
              >
                Delete Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
