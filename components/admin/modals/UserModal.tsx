'use client';

import { useState, useEffect, FormEvent } from 'react';
import { useAdminStore } from '@/store/admin-store';
import {
  X,
  User as UserIcon,
  ShieldCheck,
  Check,
  Mail,
  Phone,
  Image as ImageIcon,
  Info,
  Lock
} from 'lucide-react';
import {
  PERMISSION_MODULES,
  getDefaultPermissionsForRole
} from '@/lib/mock-data/admin/users';
import { UserRole, UserStatus, RolePermissionMap } from '@/types';

type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

export default function UserModal() {
  const { isUserModalOpen, editingUser, closeUserModal, addUser, updateUser, users, roles } = useAdminStore();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    avatar: '',
    role: 'Store Admin' as UserRole,
    status: 'Active' as UserStatus,
    permissions: getDefaultPermissionsForRole('Store Admin')
  });

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingUser) {
      const matchedRole = roles.find((r) => r.name === editingUser.role);
      setFormData({
        name: editingUser.name || '',
        email: editingUser.email || '',
        password: '',
        phone: editingUser.phone || '',
        avatar: editingUser.avatar || '',
        role: (editingUser.role || 'Store Admin') as UserRole,
        status: (
          editingUser.status === 'Inactive' || editingUser.status === 'Suspended'
            ? editingUser.status
            : 'Active'
        ) as UserStatus,
        permissions:
          editingUser.permissions ||
          matchedRole?.permissions ||
          getDefaultPermissionsForRole(editingUser.role || 'Store Admin')
      });
      setNameError('');
      setEmailError('');
      setPasswordError('');
      setSubmitError('');
    } else {
      const defaultRole = roles.find((r) => r.name === 'Store Admin') || roles[0];
      setFormData({
        name: '',
        email: '',
        password: '',
        phone: '',
        avatar: '',
        role: defaultRole?.name || 'Store Admin',
        status: 'Active',
        permissions: defaultRole?.permissions || getDefaultPermissionsForRole('Store Admin')
      });
      setNameError('');
      setEmailError('');
      setPasswordError('');
      setSubmitError('');
    }
  }, [editingUser, isUserModalOpen, roles]);

  if (!isUserModalOpen) return null;

  const selectedRoleDef = roles.find((r) => r.name === formData.role);

  const countEnabledModules = (perms: RolePermissionMap = {}) =>
    PERMISSION_MODULES.filter((mod) => {
      const m = perms[mod.id];
      return m && (m.view || m.create || m.edit || m.delete);
    }).length;

  const handleRoleChange = (newRole: UserRole) => {
    const matched = roles.find((r) => r.name === newRole);
    const defaultPerms = matched?.permissions || getDefaultPermissionsForRole(newRole);
    setFormData((prev) => ({
      ...prev,
      role: newRole,
      permissions: defaultPerms
    }));
  };

  const handlePermissionToggle = (moduleId: string, action: PermissionAction) => {
    setFormData((prev) => {
      const currentMod = prev.permissions[moduleId] || { view: false, create: false, edit: false, delete: false };
      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [moduleId]: {
            ...currentMod,
            [action]: !currentMod[action]
          }
        }
      };
    });
  };

  const handleSelectAllForModule = (moduleId: string, shouldEnable: boolean) => {
    setFormData((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [moduleId]: {
          view: shouldEnable,
          create: shouldEnable,
          edit: shouldEnable,
          delete: shouldEnable
        }
      }
    }));
  };

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).toLowerCase());
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let hasError = false;
    setSubmitError('');

    if (!formData.name.trim()) {
      setNameError('Full name is required.');
      hasError = true;
    }

    const normalizedEmail = formData.email.trim().toLowerCase();
    if (!validateEmail(normalizedEmail)) {
      setEmailError('Please enter a valid email address.');
      hasError = true;
    } else if (
      users.some(
        (u) => u.email.toLowerCase() === normalizedEmail && String(u.id) !== String(editingUser?.id)
      )
    ) {
      setEmailError('A user with this email address already exists.');
      hasError = true;
    }

    if (!editingUser && (!formData.password || formData.password.length < 8)) {
      setPasswordError('Password must be at least 8 characters and include letters and numbers.');
      hasError = true;
    }

    if (hasError) return;

    const payload = {
      ...formData,
      name: formData.name.trim(),
      email: normalizedEmail,
    };

    setIsSaving(true);
    const res = editingUser
      ? await updateUser(editingUser.id, payload)
      : await addUser(payload);
    setIsSaving(false);

    if (!res.ok && res.error) {
      setSubmitError(res.error);
    }
  };

  return (
    <div
      onClick={closeUserModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif text-[20px] font-medium text-primary">
                {editingUser ? `Edit User: ${editingUser.name}` : 'Add New Dashboard User'}
              </h3>
              <p className="text-[12.5px] text-tertiary mt-0.5">
                Assign user credentials, dashboard access roles, and granular permissions.
              </p>
            </div>
          </div>
          <button
            onClick={closeUserModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Identity Information */}
          <div className="space-y-4">
            <div className="text-[11px] font-bold text-tertiary uppercase tracking-wider">
              1. User Profile & Credentials
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[12.5px] font-semibold text-secondary">
                  Full Name <span className="text-accent-crimson">*</span>
                </label>
                <div className="relative mt-1">
                  <UserIcon className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => {
                      setFormData({ ...formData, name: e.target.value });
                      setNameError('');
                    }}
                    placeholder="e.g. Jordan Hayes"
                    className={`w-full pl-9 pr-3 py-2 text-[13px] border rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary ${
                      nameError ? 'border-accent-crimson ring-1 ring-accent-crimson' : 'border-border-subtle'
                    }`}
                  />
                </div>
                {nameError && (
                  <p className="text-[11.5px] text-accent-crimson mt-1">{nameError}</p>
                )}
              </div>

              <div>
                <label className="text-[12.5px] font-semibold text-secondary">
                  Email Address <span className="text-accent-crimson">*</span>
                </label>
                <div className="relative mt-1">
                  <Mail className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      setEmailError('');
                    }}
                    placeholder="jordan.hayes@velorafashion.com"
                    className={`w-full pl-9 pr-3 py-2 text-[13px] border rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary ${
                      emailError ? 'border-accent-crimson ring-1 ring-accent-crimson' : 'border-border-subtle'
                    }`}
                  />
                </div>
                {emailError && (
                  <p className="text-[11.5px] text-accent-crimson mt-1">{emailError}</p>
                )}
              </div>

              <div>
                <label className="text-[12.5px] font-semibold text-secondary">
                  Phone Number <span className="text-tertiary font-normal">(Optional)</span>
                </label>
                <div className="relative mt-1">
                  <Phone className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+1 (555) 000-0000"
                    className="w-full pl-9 pr-3 py-2 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
                  />
                </div>
              </div>

              <div>
                <label className="text-[12.5px] font-semibold text-secondary">
                  Profile Photo URL <span className="text-tertiary font-normal">(Optional)</span>
                </label>
                <div className="relative mt-1">
                  <ImageIcon className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={formData.avatar}
                    onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full pl-9 pr-3 py-2 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
                  />
                </div>
              </div>

              {!editingUser && (
                <div className="sm:col-span-2">
                  <label className="text-[12.5px] font-semibold text-secondary">
                    Initial Password <span className="text-accent-crimson">*</span>
                  </label>
                  <div className="relative mt-1">
                    <Lock className="w-4 h-4 text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => {
                        setFormData({ ...formData, password: e.target.value });
                        setPasswordError('');
                      }}
                      placeholder="At least 8 characters (letters & numbers)"
                      className={`w-full pl-9 pr-3 py-2 text-[13px] border rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary ${
                        passwordError ? 'border-accent-crimson ring-1 ring-accent-crimson' : 'border-border-subtle'
                      }`}
                    />
                  </div>
                  {passwordError && (
                    <p className="text-[11.5px] text-accent-crimson mt-1">{passwordError}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Role and Account Status */}
          <div className="space-y-4 pt-4 border-t border-border-subtle">
            <div className="text-[11px] font-bold text-tertiary uppercase tracking-wider">
              2. Role & Account Status
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[12.5px] font-semibold text-secondary">
                  Predefined Dashboard Role
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low text-primary focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer font-medium"
                >
                  {roles.map((role) => (
                    <option key={role.id} value={role.name}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11.5px] text-tertiary mt-1.5 leading-snug">
                  {selectedRoleDef?.description || 'Custom role configuration.'}
                </p>
                {selectedRoleDef && (
                  <p className="text-[11px] font-medium text-primary mt-1">
                    Role preset: {countEnabledModules(selectedRoleDef.permissions)} of {PERMISSION_MODULES.length} modules enabled
                  </p>
                )}
              </div>

              <div>
                <label className="text-[12.5px] font-semibold text-secondary">
                  Account Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as UserStatus })}
                  className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low text-primary focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer font-medium"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Suspended">Suspended</option>
                </select>
                <p className="text-[11.5px] text-tertiary mt-1.5 leading-snug">
                  Inactive or suspended accounts are blocked from accessing the admin console.
                </p>
              </div>
            </div>
          </div>

          {/* Granular Module Permissions Matrix */}
          <div className="space-y-4 pt-4 border-t border-border-subtle">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div>
                <div className="text-[11px] font-bold text-tertiary uppercase tracking-wider">
                  3. Granular Module Permissions
                </div>
                <p className="text-[12px] text-tertiary mt-0.5">
                  Preset according to selected role. Check or uncheck actions to customize.
                </p>
              </div>
              <div className="text-[11px] text-gold font-medium bg-gold-light/40 border border-gold-border px-2.5 py-1 rounded-md self-start sm:self-auto">
                Role Preset: {formData.role}
              </div>
            </div>

            {/* Matrix Table */}
            <div className="border border-border-subtle rounded-xl overflow-hidden bg-white shadow-2xs">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-surface-low border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider">
                    <th className="py-2.5 px-3.5">Module</th>
                    <th className="py-2.5 px-3 text-center">View</th>
                    <th className="py-2.5 px-3 text-center">Create</th>
                    <th className="py-2.5 px-3 text-center">Edit</th>
                    <th className="py-2.5 px-3 text-center">Delete</th>
                    <th className="py-2.5 px-3 text-right">Quick</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {PERMISSION_MODULES.map((mod) => {
                    const modPerms = formData.permissions?.[mod.id] || {
                      view: false,
                      create: false,
                      edit: false,
                      delete: false
                    };
                    const allChecked = modPerms.view && modPerms.create && modPerms.edit && modPerms.delete;

                    return (
                      <tr key={mod.id} className="hover:bg-surface-lowest transition-colors">
                        <td className="py-2.5 px-3.5 font-medium text-primary">
                          {mod.label}
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={!!modPerms.view}
                            onChange={() => handlePermissionToggle(mod.id, 'view')}
                            className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={!!modPerms.create}
                            onChange={() => handlePermissionToggle(mod.id, 'create')}
                            className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={!!modPerms.edit}
                            onChange={() => handlePermissionToggle(mod.id, 'edit')}
                            className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={!!modPerms.delete}
                            onChange={() => handlePermissionToggle(mod.id, 'delete')}
                            className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                          />
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleSelectAllForModule(mod.id, !allChecked)}
                            className="text-[11px] font-semibold text-tertiary hover:text-primary transition-colors"
                          >
                            {allChecked ? 'None' : 'All'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Disclaimer Alert */}
            <div className="p-3 bg-surface-low rounded-xl border border-border-subtle flex items-start gap-2.5 text-[12px] text-tertiary leading-relaxed">
              <Info className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
              <span>
                <strong>Frontend Simulation:</strong> These permissions demonstrate dashboard control for UI presentations. They do not enforce server-side security or real authentication boundaries.
              </span>
            </div>
          </div>

          {submitError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {submitError}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={closeUserModal}
              className="px-4 py-2 rounded-lg border border-border-subtle hover:bg-surface-low text-[13px] font-medium text-secondary transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>{isSaving ? 'Saving...' : editingUser ? 'Save User Changes' : 'Create User'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
