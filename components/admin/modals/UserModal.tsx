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
  Info
} from 'lucide-react';
import {
  PERMISSION_MODULES,
  USER_ROLES,
  getDefaultPermissionsForRole
} from '@/lib/mock-data/admin/users';
import { UserRole, UserStatus } from '@/types';

type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

export default function UserModal() {
  const { isUserModalOpen, editingUser, closeUserModal, addUser, updateUser } = useAdminStore();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    avatar: '',
    role: 'Store Admin' as UserRole,
    status: 'Active' as UserStatus,
    permissions: getDefaultPermissionsForRole('Store Admin')
  });

  const [emailError, setEmailError] = useState('');

  useEffect(() => {
    if (editingUser) {
      setFormData({
        name: editingUser.name || '',
        email: editingUser.email || '',
        phone: editingUser.phone || '',
        avatar: editingUser.avatar || '',
        role: (editingUser.role || 'Store Admin') as UserRole,
        status: (editingUser.status || 'Active') as UserStatus,
        permissions: editingUser.permissions || getDefaultPermissionsForRole(editingUser.role || 'Store Admin')
      });
      setEmailError('');
    } else {
      setFormData({
        name: '',
        email: '',
        phone: '',
        avatar: '',
        role: 'Store Admin',
        status: 'Active',
        permissions: getDefaultPermissionsForRole('Store Admin')
      });
      setEmailError('');
    }
  }, [editingUser, isUserModalOpen]);

  if (!isUserModalOpen) return null;

  const handleRoleChange = (newRole: UserRole) => {
    const defaultPerms = getDefaultPermissionsForRole(newRole);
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      return;
    }

    if (!validateEmail(formData.email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    if (editingUser) {
      updateUser(editingUser.id, formData);
    } else {
      addUser(formData);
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
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Jordan Hayes"
                    className="w-full pl-9 pr-3 py-2 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
                  />
                </div>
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
                  {USER_ROLES.map((role) => (
                    <option key={role.name} value={role.name}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11.5px] text-tertiary mt-1.5 leading-snug">
                  {USER_ROLES.find((r) => r.name === formData.role)?.description}
                </p>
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
                  <option value="Pending">Pending Invitation</option>
                </select>
                <p className="text-[11.5px] text-tertiary mt-1.5 leading-snug">
                  Active users can log in. Inactive accounts are suspended. Pending users await invitation acceptance.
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
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-soft text-white text-[13px] font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Check className="w-4 h-4 text-gold" />
              <span>{editingUser ? 'Save User Changes' : 'Create User'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
