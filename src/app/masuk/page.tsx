import { LoginCard } from "./login-card";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <LoginCard
      title="Masuk"
      text="Untuk saat ini khusus pengelola MagangJelas. Lowongannya bisa dibaca tanpa masuk."
    >
      <LoginForm />
    </LoginCard>
  );
}
