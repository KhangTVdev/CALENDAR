export function formatAppError(err: unknown, fallback = 'Thao tác thất bại.'): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'Bạn đang mất mạng. Dữ liệu chưa được lưu lên máy chủ — hãy kết nối lại và thử lại.';
  }
  if (!err) return fallback;
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err);

  const lower = msg.toLowerCase();
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed')) {
    return 'Không kết nối được tới Supabase (kiểm tra mạng hoặc URL dự án). Dữ liệu chưa được lưu.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Email hoặc mật khẩu không đúng.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email chưa được xác nhận. Hãy kiểm tra hộp thư hoặc tắt Confirm email trong Supabase Authentication.';
  }
  if (lower.includes('user already registered')) {
    return 'Email này đã được đăng ký. Hãy đăng nhập bằng tài khoản hiện có.';
  }
  if (lower.includes('password should be at least')) {
    return 'Mật khẩu cần tối thiểu 6 ký tự.';
  }
  if (lower.includes('row-level security')) {
    return 'Bị chặn bởi phân quyền bảo mật RLS. Hãy kiểm tra lại đăng nhập hoặc file migration SQL.';
  }
  return msg || fallback;
}
