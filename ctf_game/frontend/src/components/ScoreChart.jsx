import { useTranslation } from "react-i18next";
import { formatDate } from "../lib/format";
import styles from "./ScoreChart.module.css";

const W = 640;
const H = 200;
const PAD = 32;

/** Step chart of a player's cumulative score over time (plain SVG, no chart library). */
export default function ScoreChart({ history }) {
  const { t } = useTranslation();
  if (!history?.length) return null;

  const times = history.map((p) => new Date(p.at).getTime());
  const t0 = times[0];
  const t1 = Math.max(times.at(-1), t0 + 1);
  const max = Math.max(...history.map((p) => p.score), 1);
  const x = (time) => PAD + ((time - t0) / (t1 - t0)) * (W - 2 * PAD);
  const y = (score) => H - PAD - (score / max) * (H - 2 * PAD);

  let d = `M ${x(t0)} ${y(0)}`;
  history.forEach((p, i) => {
    d += ` H ${x(times[i])} V ${y(p.score)}`;
  });

  const last = history.at(-1);
  return (
    <figure className={styles.figure}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} role="img" aria-label={`${t("player.history")}: ${last.score}`}>
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} className={styles.axis} />
        <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} className={styles.axis} />
        <text x={PAD - 6} y={y(max) + 4} className={styles.label} textAnchor="end">
          {max}
        </text>
        <text x={PAD - 6} y={H - PAD + 4} className={styles.label} textAnchor="end">
          0
        </text>
        <path d={d} className={styles.line} />
        {history.map((p, i) => (
          <circle key={i} cx={x(times[i])} cy={y(p.score)} r="4" className={styles.dot}>
            <title>{`${formatDate(p.at)} – ${p.score}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="muted">
        {formatDate(history[0].at)} – {formatDate(last.at)}
      </figcaption>
    </figure>
  );
}
