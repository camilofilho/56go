// Public Supabase settings. The publishable key is safe to ship in the browser:
// what each person can read or change is decided by the database's access rules.
export const SUPABASE_URL = 'https://abxqyyividhkgbjzfsrf.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_5ypVoV7gjyKnO5ZPzBgLAw_RI3-_FVd';
// Short project name, taken from the address above. Used to find the stored session in the browser.
export const SUPABASE_PROJECT_REF = new URL(SUPABASE_URL).hostname.split('.')[0];
