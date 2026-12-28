/**
 * Invitation and password-reset emails link to the web app
 * (/invite/accept?token=… and /reset-password?token=…). People paste either the
 * whole link or just the code, so accept both.
 */
export function tokenFrom(text: string): string {
  const t = text.trim();
  const inLink = /[?&]token=([^&#\s]+)/.exec(t)?.[1];
  if (!inLink) return t;
  try { return decodeURIComponent(inLink); } catch { return inLink; }
}

/** The same scoring as the web app: length, mixed case, a digit, a symbol. */
export function passwordScore(password: string): number {
  return [password.length >= 8, /[a-z]/.test(password) && /[A-Z]/.test(password), /\d/.test(password), /[^A-Za-z0-9]/.test(password)].filter(Boolean).length;
}

export function validateNewPassword(password: string, confirm: string): Record<string, string> {
  const e: Record<string, string> = {};
  if (password.length < 8) e.password = 'Password must be at least 8 characters';
  else if (passwordScore(password) < 2) e.password = 'Add a number or symbol to make it stronger';
  if (confirm !== password) e.confirm = "The passwords don't match";
  return e;
}
