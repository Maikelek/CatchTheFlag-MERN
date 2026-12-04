import { CATEGORIES } from "@ctf/shared";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { CategoryBadge } from "../../components/Badges";
import styles from "./HomePage.module.css";

export default function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <div className={`page card ${styles.home}`}>
      <h1 className={styles.title}>{t("home.title")}</h1>
      <p>{t("home.intro")}</p>
      <p>{t("home.howTo")}</p>
      <div className="stack">
        <h2 className={styles.subtitle}>{t("home.categories")}</h2>
        <div className="row">
          {CATEGORIES.map((c) => (
            <CategoryBadge key={c} category={c} />
          ))}
        </div>
      </div>
      <p className="muted">{t("home.inspired")}</p>
      <div className="row">
        {user ? (
          <Link to="/levels" className="btn btn--primary">
            {t("home.toLevels")}
          </Link>
        ) : (
          <>
            <Link to="/register" className="btn btn--primary">
              {t("home.start")}
            </Link>
            <Link to="/login" className="btn">
              {t("nav.login")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
