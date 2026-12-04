import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema } from "@ctf/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import Field from "../../components/Field";
import PasswordInput from "../../components/PasswordInput";
import { errorText } from "../../lib/format";
import { fieldMessage } from "../../lib/forms";
import styles from "./AuthCard.module.css";

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: params.get("token") || "", password: "", passwordRep: "" },
  });

  const onSubmit = async (values) => {
    setError(null);
    try {
      await api.post("/auth/reset-password", values);
      setDone(true);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="page page--narrow">
      <form className={`card ${styles.card}`} onSubmit={handleSubmit(onSubmit)} noValidate>
        <h1 className={styles.title}>{t("auth.resetTitle")}</h1>
        {done ? (
          <>
            <p className="alert alert--success" role="status">
              {t("auth.resetDone")}
            </p>
            <Link to="/login" className="btn btn--primary">
              {t("auth.loginButton")}
            </Link>
          </>
        ) : (
          <>
            <input type="hidden" {...register("token")} />
            {errors.token ? (
              <p className="alert alert--error" role="alert">
                {t("errors.INVALID_TOKEN")}
              </p>
            ) : null}
            <Field label={t("profile.newPassword")} error={fieldMessage(t, errors.password?.message)}>
              <PasswordInput autoComplete="new-password" {...register("password")} />
            </Field>
            <Field label={t("profile.repeatPassword")} error={fieldMessage(t, errors.passwordRep?.message)}>
              <PasswordInput autoComplete="new-password" {...register("passwordRep")} />
            </Field>
            {error ? (
              <p className="alert alert--error" role="alert">
                {errorText(t, error)}
              </p>
            ) : null}
            <button type="submit" className="btn btn--primary btn--block" disabled={isSubmitting}>
              {t("auth.resetButton")}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
