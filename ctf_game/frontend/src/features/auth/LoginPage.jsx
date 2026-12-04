import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@ctf/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, data } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import Field from "../../components/Field";
import PasswordInput from "../../components/PasswordInput";
import { errorText } from "../../lib/format";
import { fieldMessage } from "../../lib/forms";
import styles from "./AuthCard.module.css";

export default function LoginPage() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [resent, setResent] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const from = location.state?.from;
  const target = from ? `${from.pathname}${from.search || ""}` : "/levels";

  if (user) return <Navigate to={target} replace />;

  const onSubmit = async (values) => {
    setError(null);
    setResent(false);
    try {
      const res = await data(api.post("/auth/login", values));
      setUser(res.user);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err);
    }
  };

  const resend = async () => {
    await api.post("/auth/resend-verification", { email: getValues("email") }).catch(() => {});
    setResent(true);
  };

  return (
    <div className="page page--narrow">
      <form className={`card ${styles.card}`} onSubmit={handleSubmit(onSubmit)} noValidate>
        <h1 className={styles.title}>{t("auth.loginTitle")}</h1>
        <p className="muted">{t("auth.loginIntro")}</p>
        {from ? <p className="alert alert--info">{t("auth.sessionExpired")}</p> : null}

        <Field label={t("auth.email")} error={fieldMessage(t, errors.email?.message)}>
          <input className="input" type="email" autoComplete="email" {...register("email")} />
        </Field>
        <Field label={t("auth.password")} error={fieldMessage(t, errors.password?.message)}>
          <PasswordInput autoComplete="current-password" {...register("password")} />
        </Field>

        {error ? (
          <div className="alert alert--error stack" role="alert">
            <span>{errorText(t, error)}</span>
            {error.code === "EMAIL_NOT_VERIFIED" ? (
              <button type="button" className="btn btn--small" onClick={resend}>
                {t("auth.resend")}
              </button>
            ) : null}
          </div>
        ) : null}
        {resent ? (
          <p className="alert alert--info" role="status">
            {t("auth.resent")}
          </p>
        ) : null}

        <button type="submit" className="btn btn--primary btn--block" disabled={isSubmitting}>
          {isSubmitting ? t("auth.loggingIn") : t("auth.loginButton")}
        </button>
        <div className={styles.footer}>
          <Link to="/forgot-password">{t("auth.forgot")}</Link>
          <span>
            {t("auth.noAccount")} <Link to="/register">{t("auth.signUpHere")}</Link>
          </span>
        </div>
      </form>
    </div>
  );
}
