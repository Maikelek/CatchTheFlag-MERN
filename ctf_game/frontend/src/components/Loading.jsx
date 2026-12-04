import { useTranslation } from "react-i18next";
import styles from "./Loading.module.css";

export default function Loading({ inline = false }) {
  const { t } = useTranslation();
  return (
    <div className={inline ? styles.inline : styles.wrap} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span className="visually-hidden">{t("app.loading")}</span>
    </div>
  );
}
