import { faDroplet } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { usePlayer } from "../../api/hooks";
import { CategoryBadge, DifficultyBadge } from "../../components/Badges";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import ScoreChart from "../../components/ScoreChart";
import { formatDate } from "../../lib/format";

export default function PlayerPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { data: player, isPending, error, refetch } = usePlayer(id);

  if (isPending) return <Loading />;
  if (error?.status === 404 || error?.status === 422) {
    return (
      <div className="page page--narrow card">
        <h1 className="page-title">{t("player.notFound")}</h1>
      </div>
    );
  }
  if (error)
    return (
      <div className="page">
        <ErrorState error={error} onRetry={refetch} />
      </div>
    );

  return (
    <div className="page">
      <section className="card stack">
        <h1 className="page-title">
          {t("player.title", { name: player.name })}{" "}
          {player.isAdmin ? <span className="badge badge--neutral">{t("player.admin")}</span> : null}
        </h1>
        <dl className="grid-2">
          <div>
            <dt className="muted">{t("player.rank")}</dt>
            <dd className="page-title">{player.rank ?? "–"}</dd>
          </div>
          <div>
            <dt className="muted">{t("player.score")}</dt>
            <dd className="page-title">{player.score}</dd>
          </div>
          <div>
            <dt className="muted">{t("player.solved")}</dt>
            <dd className="page-title">{player.solvedCount}</dd>
          </div>
          <div>
            <dt className="muted">{t("player.joined")}</dt>
            <dd>{formatDate(player.joinedAt)}</dd>
          </div>
        </dl>
      </section>

      {player.history.length > 0 ? (
        <section className="card stack" aria-labelledby="history-title">
          <h2 id="history-title">{t("player.history")}</h2>
          <ScoreChart history={player.history} />
        </section>
      ) : null}

      <section className="card stack" aria-labelledby="solves-title">
        <h2 id="solves-title">{t("player.solved")}</h2>
        {player.solves.length === 0 ? (
          <p className="muted">{t("player.noSolves")}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t("player.level")}</th>
                  <th scope="col">{t("levels.filterCategory")}</th>
                  <th scope="col">{t("levels.filterDifficulty")}</th>
                  <th scope="col" className="num">
                    {t("leaderboard.score")}
                  </th>
                  <th scope="col">{t("player.at")}</th>
                </tr>
              </thead>
              <tbody>
                {player.solves.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/levels/${s.id}`}>{s.title}</Link>{" "}
                      {s.first_blood ? (
                        <FontAwesomeIcon icon={faDroplet} title="First blood" className="field__error" aria-label="First blood" />
                      ) : null}
                    </td>
                    <td>
                      <CategoryBadge category={s.category} />
                    </td>
                    <td>
                      <DifficultyBadge difficulty={s.difficulty} />
                    </td>
                    <td className="num">{s.points}</td>
                    <td>{formatDate(s.solved_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
