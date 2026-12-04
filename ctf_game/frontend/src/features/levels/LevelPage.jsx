import { faArrowUpRightFromSquare, faDownload, faLightbulb, faTrophy } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { zodResolver } from "@hookform/resolvers/zod";
import { answerSchema, LIMITS } from "@ctf/shared";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { useLevel, useSubmitAnswer, useUnlockHint } from "../../api/hooks";
import { CategoryBadge, DifficultyBadge } from "../../components/Badges";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import Markdown from "../../components/Markdown";
import { errorText, randomItem } from "../../lib/format";
import { fieldMessage } from "../../lib/forms";
import { safeUrl } from "../../lib/url";
import styles from "./LevelPage.module.css";

function SolvedPanel({ result }) {
  const { t } = useTranslation();
  const heading = useRef(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className={styles.celebration} role="status">
      <FontAwesomeIcon icon={faTrophy} className={styles.trophy} aria-hidden="true" />
      <h2 ref={heading} tabIndex={-1}>
        {t("levels.solvedTitle")}
      </h2>
      <p className={styles.gain}>{t("levels.solvedPoints", { count: result.points })}</p>
      <p>{t("levels.solvedScore", { score: result.score })}</p>
      {result.firstBlood ? <p className="badge badge--accent">{t("levels.firstBlood")}</p> : null}
      <div className="row">
        {result.nextLevelId ? (
          <Link to={`/levels/${result.nextLevelId}`} className="btn btn--primary">
            {t("levels.nextLevel")}
          </Link>
        ) : (
          <p>{t("levels.allDone")}</p>
        )}
        <Link to="/levels" className="btn">
          {t("levels.backToLevels")}
        </Link>
      </div>
    </div>
  );
}

function HintBox({ level }) {
  const { t } = useTranslation();
  const unlock = useUnlockHint(level.id);
  if (!level.hasHint) return null;
  return (
    <section className={styles.hint} aria-labelledby="hint-title">
      <h2 id="hint-title" className={styles.sectionTitle}>
        <FontAwesomeIcon icon={faLightbulb} aria-hidden="true" /> {t("levels.hint")}
      </h2>
      {level.hint ? (
        <Markdown>{level.hint}</Markdown>
      ) : (
        <div className="stack">
          <p className="muted">{level.hintPenalty > 0 ? t("levels.hintCost", { count: level.hintPenalty }) : t("levels.hintFree")}</p>
          <button type="button" className="btn btn--small" onClick={() => unlock.mutate()} disabled={unlock.isPending}>
            {t("levels.showHint")}
          </button>
          {unlock.error ? <ErrorState error={unlock.error} /> : null}
        </div>
      )}
    </section>
  );
}

function AnswerForm({ level, onSolved }) {
  const { t } = useTranslation();
  const submit = useSubmitAnswer(level.id);
  const [message, setMessage] = useState(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(answerSchema), defaultValues: { answer: "" } });

  const onSubmit = async ({ answer }) => {
    setMessage(null);
    try {
      const result = await submit.mutateAsync(answer);
      if (result.correct) onSolved(result);
      else setMessage(randomItem(t("levels.wrong", { returnObjects: true })));
    } catch (err) {
      setMessage(errorText(t, err));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.answer} noValidate>
      <label htmlFor="answer" className="visually-hidden">
        {t("levels.answer")}
      </label>
      <input
        id="answer"
        className="input input--mono"
        placeholder={t("levels.answerPlaceholder")}
        autoComplete="off"
        spellCheck="false"
        maxLength={LIMITS.ANSWER_MAX}
        aria-invalid={errors.answer || message ? true : undefined}
        aria-describedby={message || errors.answer ? "answer-error" : undefined}
        {...register("answer")}
      />
      <button type="submit" className="btn btn--primary" disabled={submit.isPending}>
        {submit.isPending ? t("levels.checking") : t("levels.send")}
      </button>
      {message || errors.answer ? (
        <p id="answer-error" className={`alert alert--error ${styles.full}`} role="alert">
          {message || fieldMessage(t, errors.answer.message)}
        </p>
      ) : null}
    </form>
  );
}

export default function LevelPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { data: level, isPending, error, refetch } = useLevel(id);
  // Remember which level the result is for, so moving to the next level starts clean.
  const [solved, setSolved] = useState({ id: null, result: null });
  const result = solved.id === id ? solved.result : null;

  if (isPending) {
    return (
      <div className="page card" aria-busy="true">
        <div className={styles.skeletonTitle} />
        <div className={styles.skeletonLine} />
        <div className={styles.skeletonLine} />
        <Loading inline />
      </div>
    );
  }
  if (error?.status === 404 || error?.status === 422) {
    return (
      <div className="page page--narrow card stack">
        <h1 className="page-title">{t("levels.notFound")}</h1>
        <p>{t("levels.notFoundText")}</p>
        <Link to="/levels" className="btn btn--primary">
          {t("levels.backToLevels")}
        </Link>
      </div>
    );
  }
  if (error)
    return (
      <div className="page">
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );

  const picture = safeUrl(level.picture);
  const link = safeUrl(level.link);

  return (
    <article className={`page card ${styles.level}`}>
      <header className="stack">
        <Link to="/levels" className={styles.back}>
          ← {t("levels.backToLevels")}
        </Link>
        <div className="row">
          <CategoryBadge category={level.category} />
          <DifficultyBadge difficulty={level.difficulty} />
          <span className="badge badge--accent">{t("common.pointsLong", { count: level.points })}</span>
          {level.firstBlood ? <span className="badge badge--neutral">{t("levels.firstBloodBy", { name: level.firstBlood })}</span> : null}
        </div>
        <h1 className={styles.title}>{level.title}</h1>
      </header>

      {!level.isPublished ? <p className="alert alert--warning">{t("levels.preview")}</p> : null}

      {picture ? <img src={picture} alt="" className={styles.picture} loading="lazy" referrerPolicy="no-referrer" /> : null}

      {level.description ? (
        <section aria-labelledby="desc-title">
          <h2 id="desc-title" className={styles.sectionTitle}>
            {t("levels.description")}
          </h2>
          <Markdown>{level.description}</Markdown>
        </section>
      ) : null}

      {link || level.files.length ? (
        <div className="row">
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn--small">
              {t("levels.openLink")} <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
            </a>
          ) : null}
          {level.files.map((file) => (
            <a key={file.id} href={`/api/v1/levels/${level.id}/files/${file.id}`} className="btn btn--small" download>
              <FontAwesomeIcon icon={faDownload} aria-hidden="true" />{" "}
              <span className="visually-hidden">{t("levels.download", { name: file.name })}</span>
              <span aria-hidden="true">{file.name}</span>
            </a>
          ))}
        </div>
      ) : null}

      <HintBox level={level} />

      {result ? (
        <SolvedPanel result={result} />
      ) : level.solved ? (
        <p className="alert alert--success">{t("levels.alreadySolved")}</p>
      ) : level.isPublished ? (
        <AnswerForm level={level} onSolved={(r) => setSolved({ id, result: r })} />
      ) : null}
    </article>
  );
}
