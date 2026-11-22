import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && anonKey ? createClient(url, anonKey) : null;
const DEMO_USER_KEY = 'sahaay-demo-user';

export const usingSupabaseAuth = Boolean(supabase) && import.meta.env.VITE_DEMO_AUTH !== 'true';
const usingDemoDatabase = Boolean(supabase) && import.meta.env.VITE_DEMO_AUTH === 'true';
const usingLocalDemo = !usingSupabaseAuth && !usingDemoDatabase;

function normaliseIndianPhone(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (value.startsWith('+') && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  throw new Error('Enter a valid 10-digit mobile number.');
}

export async function restoreUser() {
  if (usingLocalDemo) {
    const saved = localStorage.getItem(DEMO_USER_KEY);
    return saved ? JSON.parse(saved) : null;
  }
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session ? toUser(data.session.user) : null;
}

export async function requestOtp(rawPhone) {
  const phone = normaliseIndianPhone(rawPhone);
  if (!usingSupabaseAuth) return { phone, demo: true };
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: { shouldCreateUser: true },
  });
  if (error) {
    if (/unsupported phone provider/i.test(error.message)) {
      throw new Error('Phone login needs an SMS provider. In Supabase, open Auth → Providers → Phone and configure Twilio, Vonage, MessageBird, or TextLocal.');
    }
    throw error;
  }
  return { phone, demo: false };
}

export async function verifyOtp(phone, token) {
  if (usingLocalDemo) {
    if (token !== '123456') throw new Error('For this local demo, use 123456.');
    const user = { id: `demo-${phone}`, phone, fullName: 'Rohit Kumar' };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
    return user;
  }
  if (usingDemoDatabase) {
    if (token !== '123456') throw new Error('For this demo, use 123456.');
    let { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw new Error('Enable Anonymous Sign-Ins in Supabase Auth, then try again.');
      sessionData = { session: data.session };
    }
    const authUser = sessionData.session.user;
    const { data: updated, error: updateError } = await supabase.auth.updateUser({ data: { phone } });
    if (updateError) throw updateError;
    const { error: profileError } = await supabase.from('profiles').upsert({ id: authUser.id, phone, full_name: updated.user.user_metadata?.full_name || null });
    if (profileError) {
      if (/duplicate key|unique/i.test(profileError.message)) throw new Error('This demo number is already used in another browser. Return to the browser where you created it.');
      throw profileError;
    }
    const { error: claimError } = await supabase.rpc('claim_demo_session', { p_phone: phone });
    if (claimError) throw claimError;
    return toUser(updated.user);
  }
  const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  if (error) throw error;
  return toUser(data.user);
}

export async function updateUserName(currentUser, fullName) {
  const cleanName = fullName.trim();
  if (!cleanName) throw new Error('Please enter your name.');
  if (usingLocalDemo) {
    const updated = { ...currentUser, fullName: cleanName };
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(updated));
    return updated;
  }
  const { data, error } = await supabase.auth.updateUser({ data: { full_name: cleanName } });
  if (error) throw error;
  // The profile row is created by the supplied database trigger. Updating it
  // keeps the app profile in sync without exposing any server-side keys.
  await supabase.from('profiles').update({ full_name: cleanName }).eq('id', data.user.id);
  return toUser(data.user);
}

export async function signOut() {
  if (usingLocalDemo) { localStorage.removeItem(DEMO_USER_KEY); return; }
  if (usingDemoDatabase) {
    const { data } = await supabase.auth.getSession();
    const phone = data.session?.user?.user_metadata?.phone;
    if (phone) await supabase.rpc('release_demo_session', { p_phone: phone });
  }
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function isDemoSessionCurrent() {
  if (!usingDemoDatabase) return true;
  const { data } = await supabase.auth.getSession();
  const phone = data.session?.user?.user_metadata?.phone;
  if (!phone) return false;
  const { data: current, error } = await supabase.rpc('is_current_demo_session', { p_phone: phone });
  if (error) throw error;
  return current === true;
}

function toUser(user) {
  return { id: user.id, phone: user.phone || user.user_metadata?.phone || '', fullName: user.user_metadata?.full_name || '' };
}
