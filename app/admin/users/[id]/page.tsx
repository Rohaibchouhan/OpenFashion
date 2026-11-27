'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAdminStore } from '@/store/admin-store';
import { adminApi } from '@/lib/api/admin';
import { User } from '@/types';
import {
  ArrowLeft,
  ShieldCheck,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Mail,
  Phone,
  Calendar,
  Clock,
  Key,
  Activity,
  Check,
  X,
  Info,
} from 'lucide-react';
import { PERMISSION_MODULES } from '@/lib/mock-data/admin/users';

export default function UserDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.id as string | undefined;

  const {
    users,
    roles,
    currentAdminUserId,
    openUserModal,
    toggleUserStatus,
    deleteUser,
  } = useAdminStore();

  const [detailedUser, setDetailedUser] = useState<User | null>(null);
  const user = detailedUser || users.find((u) => String(u.id) === String(userId));

  useEffect(() => {
    let active = true;
    if (!userId) return;
    adminApi
      .getUser(userId)
      .then((res) => {
        const fetched = res?.data?.user || res?.user;
        if (active && fetched) {
          setDetailedUser(fetched);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [userId, users]);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);

  if (!user) {
    return (
      <div className="py-20 text-center space-y-4">
        <h2 className="font-serif text-[24px] text-primary">User Account Not Found</h2>
        <p className="text-secondary text-[14px]">No dashboard user matching ID #{userId} was found.</p>
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-[13px] font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to User Management
        </Link>
      </div>
    );
  }

  const roleObj = roles.find((r) => r.name === user.role);
  const isCurrentAdmin = user.id === currentAdminUserId;

  const handleDelete = () => {
    deleteUser(user.id);
    setDeleteConfirmOpen(false);
    router.push('/admin/users');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-200">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-subtle">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/users"
            className="p-2 rounded-lg border border-border-subtle hover:bg-surface-high text-secondary hover:text-primary transition-colors flex items-center justify-center bg-white shadow-2xs"
            title="Back to User Management"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-tertiary">
              <Link href="/admin/users" className="hover:text-primary transition-colors">
                User Management
              </Link>
              <span>/</span>
              <span>{user.id}</span>
            </div>
            <h1 className="font-serif text-[26px] md:text-[30px] font-medium text-primary mt-0.5">
              {user.name}
            </h1>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => openUserModal(user)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border-subtle bg-white hover:bg-surface-high text-[13px] font-semibold text-primary transition-colors shadow-2xs"
          >
            <Edit className="w-4 h-4 text-secondary" />
            <span>Edit Profile</span>
          </button>

          <button
            disabled={isCurrentAdmin}
            onClick={() => {
              if (user.status === 'Active') {
                setDeactivateConfirmOpen(true);
              } else {
                toggleUserStatus(user.id);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-[13px] font-semibold transition-colors shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed ${
              user.status === 'Active'
                ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            {user.status === 'Active' ? (
              <>
                <XCircle className="w-4 h-4 text-amber-700" />
                <span>Deactivate User</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 text-emerald-700" />
                <span>Activate User</span>
              </>
            )}
          </button>

          <button
            disabled={isCurrentAdmin}
            onClick={() => setDeleteConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-low hover:bg-accent-crimson-bg text-secondary hover:text-accent-crimson text-[13px] font-semibold border border-border-subtle transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={isCurrentAdmin ? 'Current signed-in administrator cannot be deleted' : 'Delete User'}
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>

      {/* Profile & Account Information Card */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-border-subtle">
          <div className="flex items-center gap-4">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="w-16 h-16 rounded-full object-cover border-2 border-border-subtle shadow-xs shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary text-white font-serif text-[22px] font-bold flex items-center justify-center shadow-xs shrink-0">
                {user.initials}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-[22px] font-medium text-primary">
                  {user.name}
                </h2>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                    roleObj?.badgeColor || 'bg-surface-highest text-secondary'
                  }`}
                >
                  {user.role === 'Super Admin' && <ShieldCheck className="w-3.5 h-3.5 text-gold" />}
                  {user.role}
                </span>
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    user.status === 'Active'
                      ? 'bg-accent-green-bg text-accent-green'
                      : user.status === 'Inactive'
                      ? 'bg-accent-crimson-bg text-accent-crimson'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {user.status}
                </span>
              </div>
              <p className="text-[12.5px] text-tertiary mt-1">
                User ID: <span className="font-mono text-secondary">{user.id}</span> • Member since {user.dateAdded}
              </p>
            </div>
          </div>
        </div>

        {/* Contact & Account Telemetry Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl border border-border-subtle bg-surface-lowest">
            <span className="text-[11px] font-semibold text-tertiary uppercase tracking-wider block mb-1">
              Email Address
            </span>
            <div className="flex items-center gap-2 text-[13px] font-medium text-primary truncate">
              <Mail className="w-4 h-4 text-secondary shrink-0" />
              <span className="truncate">{user.email}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-border-subtle bg-surface-lowest">
            <span className="text-[11px] font-semibold text-tertiary uppercase tracking-wider block mb-1">
              Phone Number
            </span>
            <div className="flex items-center gap-2 text-[13px] font-medium text-primary">
              <Phone className="w-4 h-4 text-secondary shrink-0" />
              <span>{user.phone || 'Not recorded'}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-border-subtle bg-surface-lowest">
            <span className="text-[11px] font-semibold text-tertiary uppercase tracking-wider block mb-1">
              Last Active Session
            </span>
            <div className="flex items-center gap-2 text-[13px] font-medium text-primary">
              <Clock className="w-4 h-4 text-secondary shrink-0" />
              <span>{user.lastActive}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-border-subtle bg-surface-lowest">
            <span className="text-[11px] font-semibold text-tertiary uppercase tracking-wider block mb-1">
              Date Added
            </span>
            <div className="flex items-center gap-2 text-[13px] font-medium text-primary">
              <Calendar className="w-4 h-4 text-secondary shrink-0" />
              <span>{user.dateAdded}</span>
            </div>
          </div>
        </div>

        {/* Role Description Card */}
        <div className="p-4 rounded-xl border border-border-subtle bg-surface-low flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-gold shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-[13.5px] text-primary">
              Role Scope: {user.role}
            </div>
            <p className="text-[12.5px] text-secondary mt-0.5 leading-relaxed">
              {roleObj?.description || 'Standard platform role permissions.'}
            </p>
          </div>
        </div>
      </div>

      {/* ASSIGNED PERMISSIONS MATRIX */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border-subtle">
          <div>
            <h3 className="font-serif text-[19px] font-medium text-primary flex items-center gap-2">
              <Key className="w-4 h-4 text-gold" />
              <span>Assigned Module Permissions</span>
            </h3>
            <p className="text-[12.5px] text-tertiary mt-0.5">
              Granular view, create, edit, and delete permissions assigned to this user.
            </p>
          </div>
          <button
            onClick={() => openUserModal(user)}
            className="text-[12.5px] font-semibold text-primary underline hover:text-gold self-start sm:self-auto"
          >
            Customize Permissions →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider bg-surface-lowest">
                <th className="py-2.5 px-4">Dashboard Module</th>
                <th className="py-2.5 px-4 text-center">View</th>
                <th className="py-2.5 px-4 text-center">Create</th>
                <th className="py-2.5 px-4 text-center">Edit</th>
                <th className="py-2.5 px-4 text-center">Delete</th>
                <th className="py-2.5 px-4 text-right">Access Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {PERMISSION_MODULES.map((mod) => {
                const perms = user.permissions?.[mod.id] || {
                  view: false,
                  create: false,
                  edit: false,
                  delete: false,
                };

                const isFull = perms.view && perms.create && perms.edit && perms.delete;
                const isNone = !perms.view && !perms.create && !perms.edit && !perms.delete;
                const isReadOnly = perms.view && !perms.create && !perms.edit && !perms.delete;

                return (
                  <tr key={mod.id} className="hover:bg-surface-low/60 transition-colors">
                    <td className="py-3 px-4 font-medium text-primary">
                      {mod.label}
                    </td>

                    <td className="py-3 px-4 text-center">
                      {perms.view ? (
                        <Check className="w-4 h-4 text-emerald-700 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-neutral-300 mx-auto" />
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      {perms.create ? (
                        <Check className="w-4 h-4 text-emerald-700 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-neutral-300 mx-auto" />
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      {perms.edit ? (
                        <Check className="w-4 h-4 text-emerald-700 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-neutral-300 mx-auto" />
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      {perms.delete ? (
                        <Check className="w-4 h-4 text-emerald-700 mx-auto" />
                      ) : (
                        <X className="w-4 h-4 text-neutral-300 mx-auto" />
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          isFull
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : isNone
                            ? 'bg-surface-high text-tertiary'
                            : isReadOnly
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-gold-light text-gold border border-gold-border'
                        }`}
                      >
                        {isFull ? 'Full Control' : isNone ? 'No Access' : isReadOnly ? 'Read Only' : 'Custom'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Disclaimer */}
        <div className="p-3 bg-surface-low rounded-xl border border-border-subtle flex items-start gap-2.5 text-[12px] text-tertiary">
          <Info className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
          <span>
            <strong>UI Access Controls:</strong> Displayed permissions govern navigation visibility and frontend actions. This is a frontend demonstration without backend authentication barriers.
          </span>
        </div>
      </div>

      {/* ACTIVITY HISTORY TIMELINE */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
          <div>
            <h3 className="font-serif text-[19px] font-medium text-primary flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <span>User Activity History</span>
            </h3>
            <p className="text-[12.5px] text-tertiary mt-0.5">
              Recent operator audit trail and administrative actions.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-tertiary bg-surface-low border border-border-subtle px-2 py-0.5 rounded">
            Sample Log Data
          </span>
        </div>

        <div className="space-y-3 pt-1">
          {user.activityHistory && user.activityHistory.length > 0 ? (
            user.activityHistory.map((act) => (
              <div
                key={act.id}
                className="p-3.5 rounded-xl border border-border-subtle bg-surface-low/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                  <div>
                    <div className="font-medium text-[13px] text-primary">
                      {act.event}
                    </div>
                    <div className="text-[11.5px] text-tertiary flex items-center gap-2 mt-0.5">
                      <span>{act.timestamp}</span>
                      {act.category && (
                        <>
                          <span>•</span>
                          <span className="font-semibold text-gold uppercase text-[10px]">
                            {act.category}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-tertiary py-4 text-center">
              No recent activity recorded for this user.
            </p>
          )}
        </div>
      </div>

      {/* DEACTIVATE CONFIRMATION MODAL */}
      {deactivateConfirmOpen && (
        <div
          onClick={() => setDeactivateConfirmOpen(false)}
          className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-md p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-serif text-[20px] font-medium text-primary">
                Deactivate User Account?
              </h3>
              <p className="text-[13px] text-secondary leading-relaxed">
                Deactivating <strong>{user.name}</strong> ({user.email}) will mark their account Inactive in frontend state.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeactivateConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleUserStatus(user.id);
                  setDeactivateConfirmOpen(false);
                }}
                className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[13px] font-semibold shadow-sm transition-colors"
              >
                Confirm Deactivate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmOpen && (
        <div
          onClick={() => setDeleteConfirmOpen(false)}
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
                Permanently Delete User?
              </h3>
              <p className="text-[13px] text-secondary leading-relaxed">
                Are you sure you want to delete <strong>{user.name}</strong>? This action cannot be undone and will revoke all dashboard privileges.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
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
