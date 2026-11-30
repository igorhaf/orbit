export type PermissionSubject = {
  is_root?: boolean | null;
  permissions?: readonly string[] | null;
};

/** Evaluates UI access from the effective permission snapshot without treating a simulated ROOT actor as ROOT. */
export function hasEffectivePermission(subject: PermissionSubject | null | undefined, permission: string): boolean {
  return Boolean(subject?.is_root || subject?.permissions?.includes('*') || subject?.permissions?.includes(permission));
}
