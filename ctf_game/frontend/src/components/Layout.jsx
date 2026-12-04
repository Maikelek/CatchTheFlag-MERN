import { faBars, faFlag, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth, useLogout } from "../auth/AuthContext";
import { LANGUAGES } from "../i18n";
import styles from "./Layout.module.css";

function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <div className={styles.lang} role="group" aria-label={t("nav.language")}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          className={styles.langButton}
          aria-pressed={i18n.resolvedLanguage === l.code}
          onClick={() => i18n.changeLanguage(l.code)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

export default function Layout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState(null);
  const open = openOn === location.pathname;

  const onLogout = async () => {
    // Leave protected pages first, otherwise ProtectedRoute redirects with a "session expired" notice.
    navigate("/", { replace: true });
    await logout().catch(() => {});
    navigate("/login");
  };

  const link = ({ isActive }) => `${styles.link}${isActive ? ` ${styles.active}` : ""}`;

  return (
    <>
      <a href="#main" className="skip-link">
        {t("app.skip")}
      </a>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          <FontAwesomeIcon icon={faFlag} aria-hidden="true" /> {t("app.name")}
        </Link>
        <button
          type="button"
          className={styles.menuButton}
          aria-expanded={open}
          aria-controls="main-nav"
          aria-label={open ? t("nav.closeMenu") : t("nav.menu")}
          onClick={() => setOpenOn(open ? null : location.pathname)}
        >
          <FontAwesomeIcon icon={open ? faXmark : faBars} />
        </button>
        <nav id="main-nav" className={`${styles.nav}${open ? ` ${styles.open}` : ""}`} aria-label={t("nav.main")}>
          <NavLink to="/" end className={link}>
            {t("nav.home")}
          </NavLink>
          {user ? (
            <>
              <NavLink to="/levels" className={link}>
                {t("nav.levels")}
              </NavLink>
              <NavLink to="/leaderboard" className={link}>
                {t("nav.leaderboard")}
              </NavLink>
              <NavLink to="/profile" className={link}>
                {t("nav.profile")}
              </NavLink>
              {user.role === "admin" ? (
                <NavLink to="/admin" className={link}>
                  {t("nav.admin")}
                </NavLink>
              ) : null}
              <button type="button" className={`${styles.link} ${styles.logout}`} onClick={onLogout}>
                {t("nav.logout")}
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={link}>
                {t("nav.login")}
              </NavLink>
              <NavLink to="/register" className={link}>
                {t("nav.register")}
              </NavLink>
            </>
          )}
          <LanguageSwitcher />
        </nav>
      </header>
      <main id="main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
