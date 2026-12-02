/**
 * First-run onboarding gate: the completion flag + a tiny restart signal
 * so the Home screen's "Restart Setup" button can reopen onboarding
 * without prop-drilling through the app root.
 */
export const ONBOARDING_FLAG = '@shopkeeper_onboarding_v1';

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeOnboardingRestart(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function requestOnboardingRestart(): void {
  listeners.forEach((fn) => fn());
}
