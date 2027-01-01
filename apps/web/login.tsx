import { t, useLanguage } from "../../package/addon-i18n/src/ui.js";
import { useState } from "react";
import { client } from "@moonwitness/client";
import {
  AuthPanel,
  Field,
  Input,
  Button,
  PasswordInput,
  Icon,
} from "@moonwitness/ui";
export function Login({ setup, local }: { setup: boolean; local: boolean }) {
  useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <AuthPanel
      subtitle={setup ? t("PENGATURAN AWAL") : t("AKUN PENGGUNA")}
      title={setup ? t("Buat superuser pertama") : t("Masuk ke Moonwitness")}
    >
      {setup && local && (
        <p>
          {t("Akun ini akan mengelola pengguna, perusahaan, dan hak akses.")}
        </p>
      )}
      {setup && !local && (
        <p>
          {" "}
          {t(
            "Untuk mendaftar tanpa kode, buka aplikasi langsung di desktop cloud. Jika Anda mengakses dari luar, masukkan kode sekali pakai dari pengelola server.",
          )}{" "}
        </p>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          setBusy(true);
          setError("");
          try {
            if (setup) await client().onboard(data);
            await client().login({
              email: data.email,
              password: data.password,
            });
            location.replace("#/app");
            location.reload();
          } catch {
            setError(
              setup
                ? local
                  ? t(
                      "Periksa nama dan email. Jika akun sudah dibuat, muat ulang untuk masuk.",
                    )
                  : t(
                      "Periksa kode, nama, dan email. Jika akun sudah dibuat, muat ulang untuk masuk.",
                    )
                : t(
                    "Gagal masuk. Periksa email dan kata sandi atau coba lagi nanti.",
                  ),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {setup && !local && (
          <Field label={t("Kode onboarding")}>
            <Input name="code" type="password" autoComplete="off" required />
          </Field>
        )}
        {setup && (
          <Field label={t("Nama lengkap")}>
            <Input
              name="name"
              placeholder={t("Nama Anda")}
              autoComplete="name"
              maxLength={120}
              required
            />
          </Field>
        )}
        <Field label="Email">
          <Input
            name="email"
            placeholder={t("nama@contoh.id")}
            type="email"
            autoComplete="username"
            required
          />
        </Field>
        <Field label={t("Kata sandi")}>
          <PasswordInput
            name="password"
            placeholder={t("Minimal 12 karakter")}
            minLength={12}
            maxLength={256}
            autoComplete={setup ? "new-password" : "current-password"}
            required
          />
        </Field>
        <Button type="submit" disabled={busy}>
          {busy
            ? t("Memproses…")
            : setup
              ? t("Buat akun dan masuk")
              : t("Masuk")}
          <Icon name="ArrowRight" />
        </Button>
        <output role="alert">{error}</output>
      </form>
    </AuthPanel>
  );
}
