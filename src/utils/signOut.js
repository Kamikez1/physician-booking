import { authClient } from '../lib/auth-client.js';

/** Ends the session and forgets personal data kept in this browser (saved checkout/contact details). */
export async function signOutAndCleanUp() {
  await authClient.signOut();
  for (const key of Object.keys(localStorage)) if (key.startsWith('app.personal.')) localStorage.removeItem(key);
}
