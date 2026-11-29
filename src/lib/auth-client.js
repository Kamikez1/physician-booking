import { createAuthClient } from 'better-auth/react';

/** Same origin as the app (Express serves both), so no baseURL is needed. */
export const authClient = createAuthClient();
