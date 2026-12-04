import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuditLog } from "../../api/hooks";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import Pagination from "../../components/Pagination";
import { formatDate } from "../../lib/format";
import styles from "./Admin.module.css";

export default function AuditPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useAuditLog(page);
  if (isPending) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <section className="card stack">
      <h1 className="page-title">{t("admin.audit")}</h1>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t("admin.auditCols.when")}</th>
              <th scope="col">{t("admin.auditCols.who")}</th>
              <th scope="col">{t("admin.auditCols.action")}</th>
              <th scope="col">{t("admin.auditCols.target")}</th>
              <th scope="col">{t("admin.auditCols.details")}</th>
            </tr>
          </thead>
          <tbody>
            {data.items.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  {t("common.noRows")}
                </td>
              </tr>
            ) : null}
            {data.items.map((e) => (
              <tr key={e.id}>
                <td>{formatDate(e.created_at)}</td>
                <td>{e.admin_name}</td>
                <td>
                  <code>{e.action}</code>
                </td>
                <td>{e.entity_id ? `${e.entity_type} #${e.entity_id}` : e.entity_type}</td>
                <td className={styles.details}>{e.details ? JSON.stringify(e.details) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
    </section>
  );
}
