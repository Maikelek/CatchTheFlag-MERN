import { faChartPie, faClipboardList, faFlag, faUsers } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet } from "react-router-dom";
import styles from "./Admin.module.css";

const LINKS = [
  { to: "/admin", end: true, icon: faChartPie, label: "admin.dashboard" },
  { to: "/admin/levels", icon: faFlag, label: "admin.levels" },
  { to: "/admin/users", icon: faUsers, label: "admin.users" },
  { to: "/admin/audit", icon: faClipboardList, label: "admin.audit" },
];

/** Sidebar navigation (works on touch devices – no hover menus). */
export default function AdminLayout() {
  const { t } = useTranslation();
  return (
    <div className={styles.layout}>
      <nav className={styles.sidebar} aria-label={t("admin.title")}>
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `${styles.navLink}${isActive ? ` ${styles.active}` : ""}`}>
            <FontAwesomeIcon icon={l.icon} aria-hidden="true" fixedWidth /> {t(l.label)}
          </NavLink>
        ))}
      </nav>
      <div className={styles.content}>
        <Outlet />
      </div>
    </div>
  );
}
