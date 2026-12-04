import { faCheck, faFlag } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { CATEGORIES, DIFFICULTIES } from "@ctf/shared";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useLevels } from "../../api/hooks";
import { CategoryBadge, DifficultyBadge } from "../../components/Badges";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import styles from "./LevelsPage.module.css";

export default function LevelsPage() {
  const { t } = useTranslation();
  const { data, isPending, error, refetch } = useLevels();
  // Filters live in the URL, so they survive navigation back from a level.
  const [params, setParams] = useSearchParams();
  const category = params.get("category") || "";
  const difficulty = params.get("difficulty") || "";
  const hideSolved = params.get("hideSolved") === "1";

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const levels = useMemo(() => data?.items ?? [], [data]);
  const groups = useMemo(() => {
    const filtered = levels.filter(
      (l) => (!category || l.category === category) && (!difficulty || l.difficulty === difficulty) && (!hideSolved || !l.solved)
    );
    return CATEGORIES.map((c) => ({ category: c, items: filtered.filter((l) => l.category === c) })).filter((g) => g.items.length);
  }, [levels, category, difficulty, hideSolved]);

  if (isPending) return <Loading />;
  if (error)
    return (
      <div className="page">
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );

  const solved = levels.filter((l) => l.solved).length;

  return (
    <div className="page stack">
      <div className="row row--between">
        <h1 className="page-title">{t("levels.title")}</h1>
        <span className="badge badge--accent">{t("levels.progress", { solved, total: levels.length })}</span>
      </div>

      <div className={`card ${styles.filters}`}>
        <label className="field">
          <span className="field__label">{t("levels.filterCategory")}</span>
          <select className="input" value={category} onChange={(e) => setParam("category", e.target.value)}>
            <option value="">{t("levels.all")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t(`categories.${c}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{t("levels.filterDifficulty")}</span>
          <select className="input" value={difficulty} onChange={(e) => setParam("difficulty", e.target.value)}>
            <option value="">{t("levels.all")}</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {t(`difficulties.${d}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={hideSolved} onChange={(e) => setParam("hideSolved", e.target.checked ? "1" : "")} />
          {t("levels.hideSolved")}
        </label>
      </div>

      {groups.length === 0 ? <p className="card muted">{t("levels.empty")}</p> : null}

      {groups.map((group) => (
        <section key={group.category} className="card" aria-labelledby={`cat-${group.category}`}>
          <h2 id={`cat-${group.category}`} className={styles.groupTitle}>
            <CategoryBadge category={group.category} />
          </h2>
          <ul className={styles.list}>
            {group.items.map((level) => (
              <li key={level.id}>
                <Link to={`/levels/${level.id}`} className={`${styles.level}${level.solved ? ` ${styles.solved}` : ""}`}>
                  <FontAwesomeIcon icon={level.solved ? faCheck : faFlag} className={styles.icon} aria-hidden="true" />
                  <span className={styles.name}>
                    {level.title}
                    {level.solved ? <span className="visually-hidden"> ({t("levels.solved")})</span> : null}
                  </span>
                  <DifficultyBadge difficulty={level.difficulty} />
                  <span className={styles.meta}>
                    <span>{t("common.points", { count: level.points })}</span>
                    <span className="muted">{t("levels.solves", { count: level.solves })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
