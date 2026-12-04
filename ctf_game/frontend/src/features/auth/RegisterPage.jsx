import { zodResolver } from "@hookform/resolvers/zod";
import { LIMITS, registerSchema } from "@ctf/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api, data } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import Field from "../../components/Field";
import PasswordInput from "../../components/PasswordInput";
import { errorText } from "../../lib/format";
import { applyServerErrors, fieldMessage } from "../../lib/forms";
import styles from "./AuthCard.module.css";

const FIELDS = ["name", "email", "password", "passwordRep"];

export default function RegisterPage() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { name: "", email: "", password: "", passwordRep: "" } });

  if (user) return <Navigate to="/levels" replace />;

  const onSubmit = async (values) => {
    setError(null);
    try {
      const res = await data(api.post("/auth/register", values));
      if (res.verificationRequired) {
        setDone(true);
      } else {
        setUser(res.user);
        navigate("/levels", { replace: true });
      }
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, FIELDS)) setError(err);
    }
  };

  if (done) {
    return (
      <div className="page page--narrow card stack">
        <h1 className={styles.title}>{t("auth.registerTitle")}</h1>
        <p className="alert alert--success" role="status">
          {t("auth.registered")}
        </p>
        <Link to="/login" className="btn btn--primary">
          {t("auth.loginButton")}
        </Link>
      </div>
    );
  }

  return (
    <div className="page page--narrow">
      <form className={`card ${styles.card}`} onSubmit={handleSubmit(onSubmit)} noValidate>
        <h1 className={styles.title}>{t("auth.registerTitle")}</h1>
        <Field label={t("auth.name")} error={fieldMessage(t, errors.name?.message)}>
          <input className="input" autoComplete="nickname" maxLength={LIMITS.NAME_MAX} {...register("name")} />
        </Field>
        <Field label={t("auth.email")} error={fieldMessage(t, errors.email?.message)}>
          <input className="input" type="email" autoComplete="email" {...register("email")} />
        </Field>
        <Field label={t("auth.password")} error={fieldMessage(t, errors.password?.message)}>
          <PasswordInput autoComplete="new-password" {...register("password")} />
        </Field>
        <Field label={t("auth.passwordRep")} error={fieldMessage(t, errors.passwordRep?.message)}>
          <PasswordInput autoComplete="new-password" {...register("passwordRep")} />
        </Field>
        {error ? (
          <p className="alert alert--error" role="alert">
            {errorText(t, error)}
          </p>
        ) : null}
        <button type="submit" className="btn btn--primary btn--block" disabled={isSubmitting}>
          {isSubmitting ? t("auth.registering") : t("auth.registerButton")}
        </button>
        <div className={styles.footer}>
          <span>
            {t("auth.haveAccount")} <Link to="/login">{t("auth.loginHere")}</Link>
          </span>
        </div>
      </form>
    </div>
  );
}
