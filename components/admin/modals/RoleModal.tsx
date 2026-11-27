'use client';

import { useState, useEffect, FormEvent } from 'react';
import { X, ShieldCheck, Check, Info } from 'lucide-react';
import { useAdminStore } from '@/store/admin-store';
import { PERMISSION_MODULES, getDefaultPermissionsForRole } from '@/lib/mock-data/admin/users';
import { RolePermissionMap } from '@/types';

type PermissionAction = 'view' | 'create' | 'edit' | 'delete';

const BADGE_OPTIONS = [
  { label: 'Charcoal', value: 'bg-primary text-white' },
  { label: 'Gold', value: 'bg-gold-light text-gold border border-gold-border' },
  { label: 'Emerald', value: 'bg-emerald-50 text-emerald-800 border border-emerald-200' },
  { label: 'Blue', value: 'bg-blue-50 text-blue-700 border border-blue-200' },
  { label: 'Purple', value: 'bg-purple-50 text-purple-700 border border-purple-200' },
  { label: 'Neutral', value: 'bg-surface-highest text-secondary' },
];

export default function RoleModal() {
  const { isRoleModalOpen, editingRole, closeRoleModal, saveRole, roles } = useAdminStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [badgeColor, setBadgeColor] = useState(BADGE_OPTIONS[5].value);
  const [permissions, setPermissions] = useState<RolePermissionMap>(() =>
    getDefaultPermissionsForRole('Customer Support')
  );
  const [nameError, setNameError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (editingRole) {
      setName(editingRole.name);
      setDescription(editingRole.description);
      setBadgeColor(editingRole.badgeColor);
      setPermissions(editingRole.permissions);
      setNameError('');
      setSubmitError('');
    } else {
      const emptyPerms: RolePermissionMap = {};
      PERMISSION_MODULES.forEach((mod) => {
        emptyPerms[mod.id] = { view: mod.id === 'overview', create: false, edit: false, delete: false };
      });
      setName('');
      setDescription('');
      setBadgeColor(BADGE_OPTIONS[5].value);
      setPermissions(emptyPerms);
      setNameError('');
      setSubmitError('');
    }
  }, [editingRole, isRoleModalOpen]);

  if (!isRoleModalOpen) return null;

  const togglePermission = (moduleId: string, action: PermissionAction) => {
    setPermissions((prev) => {
      const current = prev[moduleId] || { view: false, create: false, edit: false, delete: false };
      return {
        ...prev,
        [moduleId]: {
          ...current,
          [action]: !current[action],
        },
      };
    });
  };

  const toggleModuleAll = (moduleId: string, enabled: boolean) => {
    setPermissions((prev) => ({
      ...prev,
      [moduleId]: {
        view: enabled,
        create: enabled,
        edit: enabled,
        delete: enabled,
      },
    }));
  };

  const setAllPermissions = (enabled: boolean) => {
    const next: RolePermissionMap = {};
    PERMISSION_MODULES.forEach((mod) => {
      next[mod.id] = {
        view: enabled,
        create: enabled,
        edit: enabled,
        delete: enabled,
      };
    });
    setPermissions(next);
  };

  const enabledModulesCount = PERMISSION_MODULES.filter((mod) => {
    const p = permissions[mod.id];
    return p && (p.view || p.create || p.edit || p.delete);
  }).length;

  const enabledActionsCount = PERMISSION_MODULES.reduce((acc, mod) => {
    const p = permissions[mod.id];
    if (!p) return acc;
    return acc + Number(p.view) + Number(p.create) + Number(p.edit) + Number(p.delete);
  }, 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError('Role name is required.');
      return;
    }
    const duplicate = roles.some(
      (r) => r.name.toLowerCase() === trimmedName.toLowerCase() && String(r.id) !== String(editingRole?.id)
    );
    if (duplicate) {
      setNameError('A role with this name already exists.');
      return;
    }

    setIsSaving(true);
    const res = await saveRole({
      id: editingRole?.id,
      name: trimmedName,
      description: description.trim() || `Custom permissions for ${trimmedName}.`,
      badgeColor,
      permissions,
    });
    setIsSaving(false);

    if (!res.ok && res.error) {
      setSubmitError(res.error);
    }
  };

  return (
    <div
      onClick={closeRoleModal}
      className="fixed inset-0 bg-primary/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl border border-border-subtle w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 border-b border-border-subtle flex items-center justify-between bg-surface-low shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary text-white flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h3 className="font-serif text-[20px] font-medium text-primary">
                {editingRole ? `Edit Role: ${editingRole.name}` : 'Create Dashboard Role'}
              </h3>
              <p className="text-[12.5px] text-tertiary mt-0.5">
                Configure role details and module-level permissions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeRoleModal}
            className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-highest transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[12.5px] font-semibold text-secondary">
                Role Name <span className="text-accent-crimson">*</span>
              </label>
              <input
                type="text"
                value={name}
                disabled={Boolean(editingRole?.isSystem)}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError('');
                }}
                placeholder="e.g. Merchandising Lead"
                className={`mt-1 w-full px-3 py-2 text-[13px] border rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary disabled:opacity-60 ${
                  nameError ? 'border-accent-crimson ring-1 ring-accent-crimson' : 'border-border-subtle'
                }`}
              />
              {editingRole?.isSystem && (
                <p className="text-[11px] text-tertiary mt-1">
                  Essential system role names are protected.
                </p>
              )}
              {nameError && <p className="text-[11.5px] text-accent-crimson mt-1">{nameError}</p>}
            </div>

            <div>
              <label className="text-[12.5px] font-semibold text-secondary">
                Badge Style
              </label>
              <select
                value={badgeColor}
                onChange={(e) => setBadgeColor(e.target.value)}
                className="mt-1 w-full text-[13px] border border-border-subtle rounded-lg px-3 py-2 bg-surface-low text-primary focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {BADGE_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12.5px] font-semibold text-secondary">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe what this role manages..."
              className="mt-1 w-full px-3 py-2 text-[13px] border border-border-subtle rounded-lg bg-surface-low focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary text-primary"
            />
          </div>

          {/* Permissions Matrix */}
          <div className="space-y-3 pt-2 border-t border-border-subtle">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-tertiary uppercase tracking-wider">
                  Module Permissions ({enabledModulesCount} / {PERMISSION_MODULES.length} modules • {enabledActionsCount} permissions)
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllPermissions(true)}
                  className="px-2.5 py-1 rounded-md text-[11.5px] font-semibold border border-border-subtle bg-white text-primary hover:bg-surface-low"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setAllPermissions(false)}
                  className="px-2.5 py-1 rounded-md text-[11.5px] font-semibold border border-border-subtle bg-white text-secondary hover:bg-surface-low"
                >
                  Clear All
                </button>
              </div>
            </div>

            {enabledActionsCount === 0 && (
              <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-800">
                No permissions selected. Users assigned to this role will have no module access in the demo.
              </div>
            )}

            <div className="border border-border-subtle rounded-xl overflow-x-auto bg-white">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead>
                  <tr className="bg-surface-low border-b border-border-subtle text-[11px] font-bold text-tertiary uppercase tracking-wider">
                    <th className="py-2.5 px-3.5">Module</th>
                    <th className="py-2.5 px-3 text-center">View</th>
                    <th className="py-2.5 px-3 text-center">Create</th>
                    <th className="py-2.5 px-3 text-center">Edit</th>
                    <th className="py-2.5 px-3 text-center">Delete</th>
                    <th className="py-2.5 px-3 text-right">Group</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {PERMISSION_MODULES.map((mod) => {
                    const p = permissions[mod.id] || {
                      view: false,
                      create: false,
                      edit: false,
                      delete: false,
                    };
                    const allChecked = p.view && p.create && p.edit && p.delete;

                    return (
                      <tr key={mod.id} className="hover:bg-surface-lowest transition-colors">
                        <td className="py-2.5 px-3.5">
                          <div className="font-medium text-primary">{mod.label}</div>
                          <div className="text-[11px] text-tertiary">{mod.description}</div>
                        </td>
                        {(['view', 'create', 'edit', 'delete'] as const).map((action) => (
                          <td key={action} className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(p[action])}
                              onChange={() => togglePermission(mod.id, action)}
                              className="w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                            />
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleModuleAll(mod.id, !allChecked)}
                            className="text-[11px] font-semibold text-tertiary hover:text-primary"
                          >
                            {allChecked ? 'Clear' : 'All'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-surface-low rounded-xl border border-border-subtle flex items-start gap-2.5 text-[12px] text-tertiary">
              <Info className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
              <span>
                <strong>Frontend-Only Limitation:</strong> Role permissions update frontend state for demonstration. Real authorization and enforcement must be implemented in the backend.
              </span>
            </div>
          </div>

          {submitError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {submitError}
            </div>
          )}

          <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={closeRoleModal}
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
              <span>{isSaving ? 'Saving...' : editingRole ? 'Save Role & Permissions' : 'Create Role'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
