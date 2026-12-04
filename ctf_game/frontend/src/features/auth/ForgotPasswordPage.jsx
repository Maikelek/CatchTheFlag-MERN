import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "@ctf/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import Field from "../../components/Field";
import { errorText } from "../../lib/format";
import { fieldMessage } from "../../lib/forms";
import styles from "./AuthCard.module.css";

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  const onSubmit = async (values) => {
    setError(null);
    try {
      await api.post("/auth/forgot-password", values);
      setSent(true);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="page page--narrow">
      <form className={`card ${styles.card}`} onSubmit={handleSubmit(onSubmit)} noValidate>
        <h1 className={styles.title}>{t("auth.forgotTitle")}</h1>
        {sent ? (
          <p className="alert alert--success" role="status">
            {t("auth.forgotSent")}
          </p>
        ) : (
          <>
            <p className="muted">{t("auth.forgotIntro")}</p>
            <Field label={t("auth.email")} error={fieldMessage(t, errors.email?.message)}>
              <input className="input" type="email" autoComplete="email" {...register("email")} />
            </Field>
            {error ? (
              <p className="alert alert--error" role="alert">
                {errorText(t, error)}
              </p>
            ) : null}
            <button type="submit" className="btn btn--primary btn--block" disabled={isSubmitting}>
              {t("auth.forgotButton")}
            </button>
          </>
        )}
        <div className={styles.footer}>
          <Link to="/login">{t("auth.loginHere")}</Link>
        </div>
      </form>
    </div>
  );
}
