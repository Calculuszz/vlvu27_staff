/**
 * Fixed so the browser and the server agree on the cookie even when they reach
 * Supabase through different addresses (the default name comes from the URL).
 */
export const cookieOptions = { name: "vlvu27-auth" };
