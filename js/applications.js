/* ใบสมัคร: สร้าง payload, บันทึก, อ่านของตัวเอง, draft สำหรับรอยืนยันอีเมล */

import { supabase } from './supabaseClient.js';

export const STATUS_LABELS = {
  pending: 'รอตรวจสอบ',
  reviewing: 'กำลังพิจารณา',
  interview: 'นัดสัมภาษณ์',
  accepted: 'ผ่านการคัดเลือก',
  rejected: 'ไม่ผ่าน'
};

export const STATUS_OPTIONS = Object.keys(STATUS_LABELS);

const DRAFT_KEY = 'infinity.pendingApplication.v1';

export function buildApplicationPayload(role, values, user) {
  return {
    user_id: user.id,
    role,
    name: values.name,
    player_name: values.name,
    email: user.email ?? null,
    age: Number.isFinite(values.age) ? values.age : null,
    character_name: null,
    discord: values.discord || null,
    reason: values.reason || null,
    experience: values.experience || null,
    status: 'pending'
  };
}

export async function submitApplication(payload) {
  if (!supabase) throw new Error('ยังไม่ได้เชื่อมต่อ Supabase');
  const { data, error } = await supabase
    .from('applications')
    .insert(payload)
    .select('id')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchMyApplications() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('applications')
    .select('id, role, status, interview_at, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export function applicationErrorMessage(error) {
  if (error?.code === '23505') return 'คุณส่งใบสมัครบทบาทนี้ไปแล้ว';
  if (error?.code === '42501' || String(error?.message || '').includes('row-level security')) {
    return 'ไม่สามารถบันทึกได้ กรุณาเข้าสู่ระบบด้วยอีเมลเดียวกับใบสมัคร';
  }
  if (error?.code === '23502') return 'ข้อมูลไม่ครบถ้วน กรุณากรอกฟอร์มให้ครบ';
  if (String(error?.message || '').includes('does not exist')) {
    return 'ฐานข้อมูลยังไม่พร้อม — กรุณารัน supabase/schema.sql ก่อน';
  }
  return 'บันทึกใบสมัครไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
}

/* draft เก็บเฉพาะข้อมูลใบสมัคร ไม่เก็บรหัสผ่าน */
export function saveDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* storage อาจถูกปิด */
  }
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}
