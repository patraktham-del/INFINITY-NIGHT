/* Supabase Auth helpers */

import { supabase } from './supabaseClient.js';

const NOT_CONFIGURED = 'ยังไม่ได้เชื่อมต่อ Supabase — กรุณาตั้งค่า .env.local ก่อน';

export function authErrorMessage(error) {
  const message = String(error?.message || error || '').toLowerCase();
  if (message.includes('already registered') || message.includes('already been registered')) {
    return 'อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ';
  }
  if (message.includes('invalid login credentials')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (message.includes('email not confirmed')) return 'อีเมลยังไม่ได้รับการยืนยัน กรุณาตรวจกล่องจดหมาย';
  if (message.includes('password should be at least')) return 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
  if (message.includes('rate limit') || message.includes('too many')) {
    return 'ทำรายการบ่อยเกินไป กรุณาลองใหม่ภายหลัง';
  }
  if (message.includes('invalid email')) return 'รูปแบบอีเมลไม่ถูกต้อง';
  return 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
}

export async function signUpAccount(email, password, metadata, redirectTo) {
  if (!supabase) throw new Error(NOT_CONFIGURED);
  const options = { data: metadata };
  if (redirectTo) options.emailRedirectTo = redirectTo;
  const { data, error } = await supabase.auth.signUp({ email, password, options });
  if (error) throw new Error(authErrorMessage(error));
  return data;
}

export async function signInAccount(email, password) {
  if (!supabase) throw new Error(NOT_CONFIGURED);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(authErrorMessage(error));
  return data;
}

export async function signOutAccount() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function getCurrentSession() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function resendConfirmation(email, redirectTo) {
  if (!supabase) throw new Error(NOT_CONFIGURED);
  const options = redirectTo ? { emailRedirectTo: redirectTo } : undefined;
  const { error } = await supabase.auth.resend({ type: 'signup', email, options });
  if (error) throw new Error(authErrorMessage(error));
}

export function isAdminUser(user) {
  return user?.app_metadata?.role === 'admin';
}
