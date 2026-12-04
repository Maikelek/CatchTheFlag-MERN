import { zodResolver } from "@hookform/resolvers/zod";
import { LIMITS, profileSchema } from "@ctf/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api, data } from "../../api/client";
import { useProfile } from "../../api/hooks";
import { useAuth } from "../../auth/AuthContext";
import Field from "../../components/Field";
import PasswordInput from "../../components/PasswordInput";
import { useToast } from "../../components/Toast";
import { errorText } from "../../lib/format";
import { applyServerErrors, fieldMessage } from "../../lib/forms";
import styles from "./ProfilePage.module.css";

const FIELDS = ["name", "email", "pass", "passRep", "currentPass"];

export default function ProfilePage() {
  const { t } = useTranslation();
  const { user, setUser } = useAuth();
  const { data: profile } = useProfile();
  const location = useLocation();
  const toast = useToast();
  const qc = useQueryClient();
  const [error, setError] = useState(null);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, email: user.email, pass: "", passRep: "", currentPass: "" },
  });

  const [pass, passRep, email] = useWatch({ control, name: ["pass", "passRep", "email"] });
  const needsCurrent = Boolean(pass || passRep) || email.trim().toLowerCase() !== user.email.toLowerCase();
  const mustChange = user.mustChangePassword || location.state?.mustChangePassword;

  const onSubmit = async (values) => {
    setError(null);
    try {
      const res = await data(api.put("/profile", values));
      const emailChanged = res.user.email.toLowerCase() !== user.email.toLowerCase();
      setUser(res.user);
      qc.invalidateQueries({ queryKey: ["profile"] });
      reset({ name: res.user.name, email: res.user.email, pass: "", passRep: "", currentPass: "" });
      toast.success(emailChanged ? `${t("profile.saved")} ${t("profile.verifyNew")}` : t("profile.saved"));
    } catch (err) {
      if (!applyServerErrors(err, setFieldError, FIELDS)) setError(err);
    }
  };

  return (
    <div className="page page--narrow">
      <div className="card stack">
        <div className={styles.head}>
          <div className={styles.avatar} aria-hidden="true">
            {(user.name || "?").charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="page-title">{t("profile.title")}</h1>
            <p className="muted">
              {t("profile.yourScore")}: <strong className={styles.score}>{profile?.score ?? "…"}</strong> · {t("profile.solved")}:{" "}
              {profile?.solvedCount ?? "…"} · <Link to={`/players/${user.id}`}>{t("profile.publicProfile")}</Link>
            </p>
          </div>
        </div>

        {mustChange ? (
          <p className="alert alert--warning" role="alert">
            {t("profile.mustChange")}
          </p>
        ) : null}

        <form className="stack" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="grid-2">
            <Field label={t("auth.name")} error={fieldMessage(t, errors.name?.message)}>
              <input className="input" autoComplete="nickname" maxLength={LIMITS.NAME_MAX} {...register("name")} />
            </Field>
            <Field label={t("auth.email")} error={fieldMessage(t, errors.email?.message)}>
              <input className="input" type="email" autoComplete="email" {...register("email")} />
            </Field>
            <Field label={t("profile.newPassword")} hint={t("profile.keepEmpty")} error={fieldMessage(t, errors.pass?.message)}>
              <PasswordInput autoComplete="new-password" {...register("pass")} />
            </Field>
            <Field label={t("profile.repeatPassword")} error={fieldMessage(t, errors.passRep?.message)}>
              <PasswordInput autoComplete="new-password" {...register("passRep")} />
            </Field>
          </div>
          {needsCurrent ? (
            <Field
              label={t("profile.currentPassword")}
              hint={t("profile.currentNeeded")}
              error={fieldMessage(t, errors.currentPass?.message)}
            >
              <PasswordInput autoComplete="current-password" {...register("currentPass")} />
            </Field>
          ) : null}
          {error ? (
            <p className="alert alert--error" role="alert">
              {errorText(t, error)}
            </p>
          ) : null}
          <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
            {isSubmitting ? t("common.saving") : t("profile.save")}
          </button>
        </form>
      </div>
    </div>
  );
}
