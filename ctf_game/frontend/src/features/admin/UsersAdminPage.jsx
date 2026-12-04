import { faEdit, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAdminUsers, useDeleteUser } from "../../api/hooks";
import { useAuth } from "../../auth/AuthContext";
import { useConfirm } from "../../components/ConfirmDialog";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import { useToast } from "../../components/Toast";
import { errorText, formatDate } from "../../lib/format";
import styles from "./Admin.module.css";

export default function UsersAdminPage() {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const { data, isPending, error, refetch } = useAdminUsers();
  const deleteUser = useDeleteUser();
  const confirm = useConfirm();
  const toast = useToast();

  if (isPending) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const onDelete = async (user) => {
    if (!(await confirm({ message: t("admin.confirmDeleteUser", { name: user.name }) }))) return;
    try {
      await deleteUser.mutateAsync(user.id);
      toast.success(t("admin.deleted"));
    } catch (err) {
      toast.error(errorText(t, err));
    }
  };

  const columns = [
    { key: "name", header: t("admin.user.name"), sortable: true, searchable: true },
    { key: "email", header: t("admin.user.email"), sortable: true, searchable: true },
    {
      key: "role",
      header: t("admin.user.role"),
      sortable: true,
      searchable: true,
      render: (u) => (
        <span className={`badge ${u.role === "admin" ? "badge--accent" : "badge--neutral"}`}>{t(`admin.user.${u.role}`)}</span>
      ),
    },
    { key: "score", header: t("admin.user.score"), sortable: true, numeric: true },
    { key: "solved_count", header: t("admin.user.solved"), sortable: true, numeric: true },
    {
      key: "last_login_at",
      header: t("admin.user.lastLogin"),
      sortable: true,
      render: (u) => formatDate(u.last_login_at) || t("common.never"),
    },
    { key: "created_at", header: t("admin.user.created"), sortable: true, render: (u) => formatDate(u.created_at) },
    {
      key: "actions",
      header: <span className="visually-hidden">{t("common.edit")}</span>,
      render: (u) => (
        <div className={styles.actions}>
          <Link to={`/admin/users/${u.id}`} className="btn btn--icon btn--small" aria-label={`${t("common.edit")}: ${u.name}`}>
            <FontAwesomeIcon icon={faEdit} />
          </Link>
          {u.id !== me.id ? (
            <button
              type="button"
              className="btn btn--icon btn--small btn--danger"
              onClick={() => onDelete(u)}
              aria-label={`${t("common.delete")}: ${u.name}`}
            >
              <FontAwesomeIcon icon={faTrash} />
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <section className="card stack">
      <div className="row row--between">
        <h1 className="page-title">{t("admin.users")}</h1>
        <Link to="/admin/users/new" className="btn btn--primary btn--small">
          <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> {t("admin.newUser")}
        </Link>
      </div>
      <DataTable columns={columns} rows={data.items} initialSort={[{ key: "score", dir: "desc" }]} />
    </section>
  );
}
