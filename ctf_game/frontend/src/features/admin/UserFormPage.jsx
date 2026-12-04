import { zodResolver } from "@hookform/resolvers/zod";
import { adminUserCreateSchema, adminUserUpdateSchema, LIMITS } from "@ctf/shared";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAdminUser, useSaveUser } from "../../api/hooks";
import ErrorState from "../../components/ErrorState";
import Field from "../../components/Field";
import Loading from "../../components/Loading";
import PasswordInput from "../../components/PasswordInput";
import { useToast } from "../../components/Toast";
import { errorText } from "../../lib/format";
import { applyServerErrors, fieldMessage } from "../../lib/forms";

const EMPTY = { name: "", email: "", password: "", bonus_points: 0, role: "player" };
const FIELDS = Object.keys(EMPTY);

/** One form for both creating and editing a user. */
export default function UserFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: user, isPending, error, refetch } = useAdminUser(id, !isNew);
  const save = useSaveUser(id);
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(isNew ? adminUserCreateSchema : adminUserUpdateSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (user) reset({ name: user.name, email: user.email, password: "", bonus_points: user.bonus_points, role: user.role });
  }, [user, reset]);

  if (!isNew && isPending) return <Loading />;
  if (!isNew && error) return <ErrorState error={error} onRetry={refetch} />;

  const onSubmit = async (values) => {
    setFormError(null);
    try {
      const res = await save.mutateAsync(values);
      toast.success(isNew ? t("admin.created") : t("admin.saved"));
      if (isNew) navigate(`/admin/users/${res.id}`, { replace: true });
      else reset({ ...values, password: "" });
    } catch (err) {
      if (!applyServerErrors(err, setError, FIELDS)) setFormError(err);
    }
  };

  const msg = (name) => fieldMessage(t, errors[name]?.message);

  return (
    <form className="card stack" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="row row--between">
        <h1 className="page-title">{isNew ? t("admin.user.newTitle") : t("admin.user.editTitle")}</h1>
        {!isNew ? (
          <span className="muted">
            {t("admin.user.score")}: {user.score} · {t("admin.user.solved")}: {user.solved_count}
          </span>
        ) : null}
      </div>
      <div className="grid-2">
        <Field label={t("admin.user.name")} error={msg("name")}>
          <input className="input" maxLength={LIMITS.NAME_MAX} autoComplete="off" {...register("name")} />
        </Field>
        <Field label={t("admin.user.email")} error={msg("email")}>
          <input className="input" type="email" autoComplete="off" {...register("email")} />
        </Field>
        <Field
          label={isNew ? t("admin.user.password") : t("admin.user.newPassword")}
          hint={isNew ? undefined : t("admin.user.keepEmpty")}
          error={msg("password")}
        >
          <PasswordInput autoComplete="new-password" {...register("password")} />
        </Field>
        <Field label={t("admin.user.bonus")} hint={t("admin.user.bonusHelp")} error={msg("bonus_points")}>
          <input className="input" type="number" {...register("bonus_points")} />
        </Field>
      </div>
      <fieldset className="stack">
        <legend className="field__label">{t("admin.user.role")}</legend>
        <div className="row">
          {["player", "admin"].map((role) => (
            <label key={role} className="checkbox">
              <input type="radio" value={role} {...register("role")} /> {t(`admin.user.${role}`)}
            </label>
          ))}
        </div>
        {errors.role ? (
          <span className="field__error" role="alert">
            {msg("role")}
          </span>
        ) : null}
      </fieldset>
      {formError ? (
        <p className="alert alert--error" role="alert">
          {errorText(t, formError)}
        </p>
      ) : null}
      <div className="row">
        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
          {isSubmitting ? t("common.saving") : t("common.save")}
        </button>
        <Link to="/admin/users" className="btn">
          {t("common.back")}
        </Link>
      </div>
    </form>
  );
}
