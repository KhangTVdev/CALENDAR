import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { useAuth } from './contexts/AuthContext';
import { PomodoroProvider } from './contexts/PomodoroContext';
import { isSupabaseConfigured } from './lib/supabase';
import { ExamPage } from './pages/ExamPage';
import { FitnessPage } from './pages/FitnessPage';
import { HabitsPage } from './pages/HabitsPage';
import { HomePage } from './pages/HomePage';
import { MonthPage } from './pages/MonthPage';
import { NutritionPage } from './pages/NutritionPage';
import { PomodoroPage } from './pages/PomodoroPage';
import { WeekPage } from './pages/WeekPage';
import { WeightPage } from './pages/WeightPage';

function MissingEnvScreen() {
  return (
    <div className="min-h-screen bg-light-surface flex items-center justify-center p-gutter-lg">
      <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md">
        <h1 className="font-headline text-headline-md text-light-on-surface">
          Thiếu cấu hình Supabase (.env)
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Hãy tạo file <code className="font-mono text-mono-sm">.env</code> ở thư mục gốc dự án
          (copy từ <code className="font-mono text-mono-sm">.env.example</code>) và điền:
        </p>
        <pre className="p-gutter-md rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm overflow-x-auto">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...`}
        </pre>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Sau khi lưu file <code className="font-mono text-mono-sm">.env</code>, hãy khởi động lại{' '}
          <code className="font-mono text-mono-sm">npm run dev</code>.
        </p>
      </div>
    </div>
  );
}

export function App() {
  const { user, loading } = useAuth();

  if (!isSupabaseConfigured) {
    return <MissingEnvScreen />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center p-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-xl py-gutter-lg font-body text-body-md text-light-on-surface-variant">
          Đang kiểm tra phiên đăng nhập...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <PomodoroProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/week" element={<WeekPage />} />
          <Route path="/month" element={<MonthPage />} />
          <Route path="/habits" element={<HabitsPage />} />
          <Route path="/weight" element={<WeightPage />} />
          <Route path="/fitness" element={<FitnessPage />} />
          <Route path="/nutrition" element={<NutritionPage />} />
          <Route path="/exam" element={<ExamPage />} />
          <Route path="/pomodoro" element={<PomodoroPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </PomodoroProvider>
  );
}

export default App;
