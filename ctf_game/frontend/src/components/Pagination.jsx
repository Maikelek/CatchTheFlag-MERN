import { useTranslation } from "react-i18next";

export default function Pagination({ page, pageSize, total, onChange }) {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="row row--between" aria-label="pagination">
      <button type="button" className="btn btn--small" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t("common.previous")}
      </button>
      <span className="muted">{t("common.page", { page, pages })}</span>
      <button type="button" className="btn btn--small" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t("common.next")}
      </button>
    </nav>
  );
}
