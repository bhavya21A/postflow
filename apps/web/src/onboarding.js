// The JWT session ID is only a React cache key. The database independently
// authenticates the caller and derives the authoritative ID from auth.jwt().
export function sessionKey(session) {
  try {
    const part = session?.access_token?.split('.')[1];
    if (!part) return null;
    return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).session_id || null;
  } catch { return null; }
}

export function overviewGreeting(user, firstSession) {
  const meta = user?.user_metadata || {};
  const name = [meta.full_name, meta.name].find(value => typeof value === 'string' && value.trim());
  const firstName = name?.trim().split(/\s+/)[0] || '';
  if (firstSession === true) return 'Welcome to ApnaFlow' + (firstName ? ', ' + firstName : '');
  if (firstSession === false) return 'Welcome back' + (firstName ? ', ' + firstName : '');
  return firstName ? 'Hello, ' + firstName : 'Your publishing workspace';
}

export function overviewMembership(entitlement) {
  if (!entitlement) return null;
  if (entitlement.status === 'owner') return 'Lifetime Premium';
  if (entitlement.status === 'paid') return 'Premium';
  if (entitlement.status === 'trial') {
    const end = new Date(entitlement.trial_ends_at);
    if (entitlement.trial_ends_at && Number.isFinite(end.getTime())) return 'Trial ends ' + end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
  if (!entitlement.gate_enabled) return 'Preview access · 7-day trials will require AutoPay when billing launches.';
  if (entitlement.status === 'expired') return 'Trial expired';
  return 'Trial not started';
}
