import React from 'react';
import { Session } from '@supabase/supabase-js';
import { LogIn } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import logoImg from '../assets/images/logo_1782269852938.jpg';

interface AuthGateProps {
  children: React.ReactNode;
}

export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const [session, setSession] = React.useState<Session | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Supabase auth errors come back in English; the rest of the screen is Thai.
  const toThaiAuthError = (message: string): string => {
    const lower = message.toLowerCase();
    if (lower.includes('invalid login credentials')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองใหม่';
    if (lower.includes('email not confirmed')) return 'อีเมลนี้ยังไม่ได้ยืนยัน กรุณาติดต่อผู้ดูแลระบบ';
    if (lower.includes('email logins are disabled') || lower.includes('email_provider_disabled')) {
      return 'ระบบล็อกอินด้วยอีเมลถูกปิดอยู่ กรุณาติดต่อผู้ดูแลระบบ (เปิด Email provider ใน Supabase)';
    }
    if (lower.includes('too many requests') || lower.includes('rate limit')) return 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
    if (lower.includes('network') || lower.includes('fetch')) return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่';
    return `เข้าสู่ระบบไม่สำเร็จ: ${message}`;
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setAuthError(null);
    setSubmitting(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setAuthError(toThaiAuthError(error.message));
    } catch {
      setAuthError('เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="erp flex min-h-dvh items-center justify-center bg-cream p-6 font-sans text-ink">
        <div className="w-full max-w-md space-y-3 rounded-3xl border border-copper/25 bg-paper p-6 shadow-[0_1px_2px_rgba(54,36,15,0.06),0_12px_28px_-16px_rgba(54,36,15,0.14)]">
          <h1 className="text-lg font-bold text-ink">Supabase ยังไม่ได้ตั้งค่า</h1>
          <p className="text-sm leading-relaxed text-muted">
            กรุณาเพิ่ม `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` ใน local `.env` และ Vercel Environment Variables
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="erp flex min-h-dvh items-center justify-center bg-cream p-6 font-sans text-ink">
        <div
          role="status"
          className="w-full max-w-sm space-y-4 rounded-3xl border border-bark/12 bg-paper p-6 shadow-[0_1px_2px_rgba(54,36,15,0.06)]"
        >
          <div className="flex items-center gap-3">
            <div className="erp-shimmer size-11 shrink-0 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <div className="erp-shimmer h-4 w-32 rounded-md" />
              <div className="erp-shimmer h-3.5 w-44 rounded-md" />
            </div>
          </div>
          <p className="text-xs font-medium text-muted">กำลังตรวจสอบสถานะเข้าสู่ระบบ…</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="erp flex min-h-dvh items-center justify-center bg-cream p-5 font-sans text-ink">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm space-y-5 rounded-3xl border border-bark/12 bg-paper p-6 shadow-[0_1px_2px_rgba(54,36,15,0.06),0_12px_28px_-16px_rgba(54,36,15,0.16)] sm:p-7"
        >
          <div className="space-y-3">
            <div className="flex size-12 items-center justify-center overflow-hidden rounded-2xl border border-bark/12 bg-panel shadow-[0_1px_2px_rgba(54,36,15,0.06)]">
              <img
                src={logoImg}
                alt="Buddy ERP Logo"
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h1 className="text-xl font-bold text-ink">เข้าสู่ระบบ Buddy ERP</h1>
              <p className="mt-1 text-xs text-muted">ระบบจัดการสต็อกและออเดอร์ Buddy Camping</p>
            </div>
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-semibold text-ink">
              อีเมล
              <input
                type="email"
                required
                disabled={submitting}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-bark/15 bg-cream px-3.5 py-2.5 text-base font-normal text-ink placeholder:text-muted transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-copper disabled:cursor-not-allowed disabled:opacity-65"
              />
            </label>
            <label className="block text-sm font-semibold text-ink">
              รหัสผ่าน
              <input
                type="password"
                required
                disabled={submitting}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-bark/15 bg-cream px-3.5 py-2.5 text-base font-normal text-ink placeholder:text-muted transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-copper disabled:cursor-not-allowed disabled:opacity-65"
              />
            </label>
          </div>

          {authError && (
            <p
              role="alert"
              className="rounded-xl border border-clay/25 bg-clay/8 p-3 text-sm font-medium text-clay"
            >
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-copper px-4 py-3 text-sm font-bold text-white transition-colors duration-150 ease-out hover:bg-bark2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="size-4 shrink-0" aria-hidden="true" />
            <span>{submitting ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</span>
          </button>
        </form>
      </div>
    );
  }

  return <>{children}</>;
};
