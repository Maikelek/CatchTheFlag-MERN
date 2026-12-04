import { faTrash, faUpload } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { CATEGORIES, DIFFICULTIES, LIMITS, levelSchema } from "@ctf/shared";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAdminLevel, useDeleteLevelFile, useSaveLevel, useUploadLevelFile } from "../../api/hooks";
import { useConfirm } from "../../components/ConfirmDialog";
import ErrorState from "../../components/ErrorState";
import Field from "../../components/Field";
import Loading from "../../components/Loading";
import { useToast } from "../../components/Toast";
import { errorText } from "../../lib/format";
import { applyServerErrors, fieldMessage } from "../../lib/forms";
import styles from "./Admin.module.css";

const EMPTY = {
  title: "",
  description: "",
  hint: "",
  hint_penalty: 0,
  flag: "",
  flag_case_sensitive: true,
  points: 10,
  category: "web",
  difficulty: "easy",
  link: "",
  picture: "",
  is_published: false,
};
const FIELDS = Object.keys(EMPTY);

const toForm = (level) => ({
  ...EMPTY,
  ...Object.fromEntries(FIELDS.map((k) => [k, level[k] ?? EMPTY[k]])),
});

function LevelFiles({ levelId, files }) {
  const { t } = useTranslation();
  const upload = useUploadLevelFile(levelId);
  const remove = useDeleteLevelFile(levelId);
  const confirm = useConfirm();
  const toast = useToast();
  const input = useRef(null);

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await upload.mutateAsync(file);
      toast.success(t("admin.created"));
    } catch (err) {
      toast.error(errorText(t, err));
    } finally {
      e.target.value = "";
    }
  };

  const onDelete = async (file) => {
    if (!(await confirm({ message: t("admin.level.deleteFile", { name: file.name }) }))) return;
    remove.mutate(file.id, { onError: (err) => toast.error(errorText(t, err)) });
  };

  return (
    <section className="card stack" aria-labelledby="files-title">
      <h2 id="files-title">{t("admin.level.files")}</h2>
      {files.length === 0 ? <p className="muted">{t("admin.level.noFiles")}</p> : null}
      <ul className={styles.files}>
        {files.map((file) => (
          <li key={file.id} className={styles.fileRow}>
            <span>
              {file.name} <span className="muted">({Math.ceil(file.size / 1024)} kB)</span>
            </span>
            <button
              type="button"
              className="btn btn--icon btn--small btn--danger"
              onClick={() => onDelete(file)}
              aria-label={t("admin.level.deleteFile", { name: file.name })}
            >
              <FontAwesomeIcon icon={faTrash} />
            </button>
          </li>
        ))}
      </ul>
      <div>
        <input ref={input} type="file" className="visually-hidden" id="level-file" onChange={onUpload} />
        <button type="button" className="btn btn--small" onClick={() => input.current?.click()} disabled={upload.isPending}>
          <FontAwesomeIcon icon={faUpload} aria-hidden="true" /> {upload.isPending ? t("admin.level.uploading") : t("admin.level.upload")}
        </button>
      </div>
    </section>
  );
}

/** One form for both creating and editing a level. */
export default function LevelFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: level, isPending, error, refetch } = useAdminLevel(id, !isNew);
  const save = useSaveLevel(id);
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(levelSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (level) reset(toForm(level));
  }, [level, reset]);

  if (!isNew && isPending) return <Loading />;
  if (!isNew && error) return <ErrorState error={error} onRetry={refetch} />;

  const onSubmit = async (values) => {
    setFormError(null);
    try {
      const res = await save.mutateAsync(values);
      toast.success(isNew ? t("admin.created") : t("admin.saved"));
      if (isNew) navigate(`/admin/levels/${res.id}`, { replace: true });
    } catch (err) {
      if (!applyServerErrors(err, setError, FIELDS)) setFormError(err);
    }
  };

  const msg = (name) => fieldMessage(t, errors[name]?.message);
  const optional = t("admin.level.optional");

  return (
    <>
      <form className="card stack" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="row row--between">
          <h1 className="page-title">{isNew ? t("admin.level.newTitle") : t("admin.level.editTitle")}</h1>
          {!isNew ? (
            <Link to={`/levels/${id}`} className="btn btn--small">
              {t("admin.preview")}
            </Link>
          ) : null}
        </div>
        <div className="grid-2">
          <Field label={t("admin.level.title")} error={msg("title")}>
            <input className="input" maxLength={LIMITS.TITLE_MAX} {...register("title")} />
          </Field>
          <Field label={t("admin.level.points")} error={msg("points")}>
            <input className="input" type="number" min={1} max={LIMITS.POINTS_MAX} {...register("points")} />
          </Field>
          <Field label={t("admin.level.category")} error={msg("category")}>
            <select className="input" {...register("category")}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`categories.${c}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("admin.level.difficulty")} error={msg("difficulty")}>
            <select className="input" {...register("difficulty")}>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {t(`difficulties.${d}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label={t("admin.level.description")} optionalLabel={optional} error={msg("description")}>
          <textarea className="input" rows={8} maxLength={LIMITS.DESCRIPTION_MAX} {...register("description")} />
        </Field>
        <div className="grid-2">
          <Field label={t("admin.level.hint")} optionalLabel={optional} error={msg("hint")}>
            <textarea className="input" rows={3} maxLength={LIMITS.HINT_MAX} {...register("hint")} />
          </Field>
          <Field label={t("admin.level.hintPenalty")} error={msg("hint_penalty")}>
            <input className="input" type="number" min={0} {...register("hint_penalty")} />
          </Field>
          <Field label={t("admin.level.flag")} error={msg("flag")}>
            <input className="input input--mono" autoComplete="off" spellCheck="false" maxLength={LIMITS.FLAG_MAX} {...register("flag")} />
          </Field>
          <div className="stack">
            <label className="checkbox">
              <input type="checkbox" {...register("flag_case_sensitive")} /> {t("admin.level.caseSensitive")}
            </label>
            <label className="checkbox">
              <input type="checkbox" {...register("is_published")} /> {t("admin.level.published")}
            </label>
          </div>
          <Field label={t("admin.level.link")} optionalLabel={optional} error={msg("link")}>
            <input className="input" type="url" placeholder="https://" {...register("link")} />
          </Field>
          <Field label={t("admin.level.picture")} optionalLabel={optional} error={msg("picture")}>
            <input className="input" type="url" placeholder="https://" {...register("picture")} />
          </Field>
        </div>
        {formError ? (
          <p className="alert alert--error" role="alert">
            {errorText(t, formError)}
          </p>
        ) : null}
        <div className="row">
          <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
            {isSubmitting ? t("common.saving") : t("common.save")}
          </button>
          <Link to="/admin/levels" className="btn">
            {t("common.back")}
          </Link>
        </div>
      </form>
      {isNew ? <p className="muted">{t("admin.level.filesAfterSave")}</p> : <LevelFiles levelId={id} files={level.files} />}
    </>
  );
}
