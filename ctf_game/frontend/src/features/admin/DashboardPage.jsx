import { faFileCsv } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAdminStats } from "../../api/hooks";
import { CategoryBadge } from "../../components/Badges";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import { formatDate } from "../../lib/format";
import styles from "./Admin.module.css";

const pct = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)} %` : "–");

export default function DashboardPage() {
  const { t } = useTranslation();
  const { data, isPending, error, refetch } = useAdminStats();
  if (isPending) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const { totals } = data;
  const tiles = [
    ["users", totals.users],
    ["players", totals.players],
    ["admins", totals.admins],
    ["levels", totals.levels],
    ["publishedLevels", totals.published_levels],
    ["maxPoints", totals.max_points],
    ["solves", totals.solves],
    ["successRate", pct(totals.correct_attempts, totals.attempts)],
  ];

  const levelColumns = [
    {
      key: "title",
      header: t("admin.level.title"),
      sortable: true,
      searchable: true,
      render: (l) => <Link to={`/admin/levels/${l.id}`}>{l.title}</Link>,
    },
    { key: "category", header: t("admin.level.category"), sortable: true, render: (l) => <CategoryBadge category={l.category} /> },
    {
      key: "is_published",
      header: t("admin.published"),
      sortable: true,
      render: (l) => (l.is_published ? t("common.yes") : t("common.no")),
    },
    { key: "solves", header: t("admin.level.solves"), sortable: true, numeric: true },
    { key: "attempts", header: t("admin.attempts"), sortable: true, numeric: true },
    {
      key: "success",
      header: t("admin.success"),
      sortable: true,
      numeric: true,
      sortValue: (l) => (l.attempts ? l.correct_attempts / l.attempts : -1),
      render: (l) => pct(l.correct_attempts, l.attempts),
    },
  ];

  return (
    <>
      <section className="card stack">
        <div className="row row--between">
          <h1 className="page-title">{t("admin.dashboard")}</h1>
          <a href="/api/v1/admin/export/results.csv" className="btn btn--small" download>
            <FontAwesomeIcon icon={faFileCsv} aria-hidden="true" /> {t("admin.export")}
          </a>
        </div>
        <div className={styles.tiles}>
          {tiles.map(([key, value]) => (
            <div key={key} className={styles.tile}>
              <span className="muted">{t(`admin.totals.${key}`)}</span>
              <span className={styles.tileValue}>{value}</span>
            </div>
          ))}
          {data.bestPlayer ? (
            <div className={styles.tile}>
              <span className="muted">{t("admin.totals.bestPlayer")}</span>
              <Link to={`/players/${data.bestPlayer.id}`} className={styles.tileValue}>
                {data.bestPlayer.name} ({data.bestPlayer.score})
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <section className="card stack">
        <h2>{t("admin.levelStats")}</h2>
        <DataTable columns={levelColumns} rows={data.levels} pageSize={15} />
      </section>

      <div className="grid-2">
        <section className="card stack">
          <h2>{t("admin.latestPlayers")}</h2>
          <ul className="stack">
            {data.latestPlayers.map((p) => (
              <li key={p.id} className="row row--between">
                <Link to={`/admin/users/${p.id}`}>{p.name}</Link>
                <span className="muted">{formatDate(p.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card stack">
          <h2>{t("admin.latestSolves")}</h2>
          <ul className="stack">
            {data.latestSolves.map((s) => (
              <li key={`${s.user_id}-${s.level_id}`} className="row row--between">
                <span>
                  <Link to={`/players/${s.user_id}`}>{s.name}</Link> → {s.title}
                </span>
                <span className="muted">{formatDate(s.solved_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
