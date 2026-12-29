import { useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const online = useOnlineStatus();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!online) {
      setErrorMsg('Bạn đang mất mạng. Hãy kết nối internet để đăng nhập hoặc đăng ký.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Vui lòng nhập email.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMsg('Mật khẩu nhập lại không khớp.');
      return;
    }

    setSubmitting(true);
    if (mode === 'login') {
      const res = await signIn(email, password);
      if (res.error) setErrorMsg(res.error);
    } else {
      const res = await signUp(email, password);
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.needsEmailConfirmation) {
        setInfoMsg(
          'Đăng ký thành công! Hãy mở email của bạn để bấm link xác nhận (hoặc tắt Confirm email trong Supabase nếu bạn muốn đăng nhập ngay).',
        );
      }
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-gutter-lg">
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              bolt
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface">MyFlow</span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              Kế hoạch cá nhân · Mục tiêu 2027
            </span>
          </div>
        </div>

        {!online && (
          <div
            role="alert"
            className="p-gutter-md rounded-sm bg-warning-container text-on-warning-container font-body text-body-sm flex items-start gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              wifi_off
            </span>
            <span>Đang ngoại tuyến. Cần kết nối mạng để xác thực tài khoản Supabase.</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-gutter-sm rounded-xs font-label text-label-lg transition-colors duration-state-change ${
              mode === 'login'
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-gutter-sm rounded-xs font-label text-label-lg transition-colors duration-state-change ${
              mode === 'signup'
                ? 'bg-light-surface-container-lowest text-light-primary border border-light-outline-variant'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Tạo tài khoản
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tenban@example.com"
              className="w-full rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Mật khẩu</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm pr-12 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-light-on-surface-variant hover:text-light-on-surface"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </label>

          {mode === 'signup' && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Nhập lại mật khẩu
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="w-full rounded-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-gutter-md rounded-sm bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-gutter-md rounded-sm bg-success-container text-on-success-container font-body text-body-sm"
            >
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-gutter-md px-gutter-lg rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 transition-colors duration-state-change"
          >
            {submitting
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập vào MyFlow'
                : 'Đăng ký tài khoản'}
          </button>
        </form>

        <p className="font-body text-body-sm text-light-on-surface-variant text-center">
          Dữ liệu cá nhân được bảo vệ riêng tư theo tài khoản bằng Supabase Row Level Security.
        </p>
      </div>
    </div>
  );
}
