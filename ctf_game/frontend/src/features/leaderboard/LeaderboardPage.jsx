import { faDroplet, faTrophy } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { useLeaderboard } from "../../api/hooks";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import Pagination from "../../components/Pagination";
import styles from "./LeaderboardPage.module.css";

export default function LeaderboardPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { data, isPending, error, refetch } = useLeaderboard(page);

  if (isPending) return <Loading />;
  if (error)
    return (
      <div className="page">
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );

  return (
    <div className="page card stack">
      <h1 className="page-title">
        <FontAwesomeIcon icon={faTrophy} className={styles.trophy} aria-hidden="true" /> {t("leaderboard.title")}
      </h1>
      <p className="muted">{t("leaderboard.subtitle")}</p>
      {data.items.length === 0 ? (
        <p>{t("leaderboard.empty")}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("leaderboard.rank")}</th>
                <th scope="col">{t("leaderboard.player")}</th>
                <th scope="col" className="num">
                  {t("leaderboard.solved")}
                </th>
                <th scope="col" className="num">
                  {t("leaderboard.firstBloods")}
                </th>
                <th scope="col" className="num">
                  {t("leaderboard.score")}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id} className={row.rank <= 3 ? styles[`top${row.rank}`] : undefined}>
                  <td>
                    <span className={styles.rank}>{row.rank}</span>
                  </td>
                  <td>
                    <Link to={`/players/${row.id}`}>{row.name}</Link>
                  </td>
                  <td className="num">{row.solved_count}</td>
                  <td className="num">
                    {row.first_bloods > 0 ? (
                      <>
                        <FontAwesomeIcon icon={faDroplet} className={styles.blood} aria-hidden="true" /> {row.first_bloods}
                      </>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className={`num ${styles.score}`}>{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={(p) => setParams({ page: String(p) })} />
    </div>
  );
}
