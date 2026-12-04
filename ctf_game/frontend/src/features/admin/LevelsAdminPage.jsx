import { faArrowDown, faArrowUp, faEdit, faEye, faGripVertical, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAdminLevels, useDeleteLevel, useReorderLevels, useSetPublished } from "../../api/hooks";
import { CategoryBadge, DifficultyBadge } from "../../components/Badges";
import { useConfirm } from "../../components/ConfirmDialog";
import DataTable from "../../components/DataTable";
import ErrorState from "../../components/ErrorState";
import Loading from "../../components/Loading";
import { useToast } from "../../components/Toast";
import { errorText } from "../../lib/format";
import styles from "./Admin.module.css";

/** Drag & drop ordering (with arrow buttons for keyboard and touch users). */
function LevelOrder({ levels }) {
  const { t } = useTranslation();
  const toast = useToast();
  const reorder = useReorderLevels();
  const [items, setItems] = useState(levels);
  const [dragging, setDragging] = useState(null);

  const dirty = items.some((l, i) => l.id !== levels[i]?.id);
  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const save = async () => {
    try {
      await reorder.mutateAsync(items.map((l) => l.id));
      toast.success(t("admin.orderSaved"));
    } catch (err) {
      toast.error(errorText(t, err));
    }
  };

  return (
    <section className="card stack" aria-labelledby="order-title">
      <div className="row row--between">
        <h2 id="order-title">{t("admin.order")}</h2>
        <div className="row">
          <button type="button" className="btn btn--small" disabled={!dirty} onClick={() => setItems(levels)}>
            {t("common.cancel")}
          </button>
          <button type="button" className="btn btn--primary btn--small" disabled={!dirty || reorder.isPending} onClick={save}>
            {reorder.isPending ? t("common.saving") : t("common.save")}
          </button>
        </div>
      </div>
      <p className="muted">{t("admin.dragHint")}</p>
      <ol className={styles.orderList}>
        {items.map((level, index) => (
          <li
            key={level.id}
            className={styles.orderItem}
            draggable
            data-dragging={dragging === index}
            onDragStart={(e) => {
              setDragging(index);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragging !== null && dragging !== index) {
                move(dragging, index);
                setDragging(index);
              }
            }}
            onDragEnd={() => setDragging(null)}
          >
            <FontAwesomeIcon icon={faGripVertical} className="muted" aria-hidden="true" />
            <span className="muted">{index + 1}.</span>
            <span className={styles.orderTitle}>{level.title}</span>
            <button
              type="button"
              className="btn btn--icon btn--small"
              onClick={() => move(index, index - 1)}
              disabled={index === 0}
              aria-label={t("admin.moveUp", { title: level.title })}
            >
              <FontAwesomeIcon icon={faArrowUp} />
            </button>
            <button
              type="button"
              className="btn btn--icon btn--small"
              onClick={() => move(index, index + 1)}
              disabled={index === items.length - 1}
              aria-label={t("admin.moveDown", { title: level.title })}
            >
              <FontAwesomeIcon icon={faArrowDown} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function LevelsAdminPage() {
  const { t } = useTranslation();
  const { data, isPending, error, refetch } = useAdminLevels();
  const deleteLevel = useDeleteLevel();
  const setPublished = useSetPublished();
  const confirm = useConfirm();
  const toast = useToast();

  if (isPending) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const onDelete = async (level) => {
    if (!(await confirm({ message: t("admin.confirmDeleteLevel", { name: level.title }) }))) return;
    try {
      await deleteLevel.mutateAsync(level.id);
      toast.success(t("admin.deleted"));
    } catch (err) {
      toast.error(errorText(t, err));
    }
  };

  const togglePublished = async (level) => {
    try {
      await setPublished.mutateAsync({ id: level.id, published: !level.is_published });
    } catch (err) {
      toast.error(errorText(t, err));
    }
  };

  const columns = [
    { key: "sort_order", header: "#", sortable: true, numeric: true },
    { key: "title", header: t("admin.level.title"), sortable: true, searchable: true },
    {
      key: "category",
      header: t("admin.level.category"),
      sortable: true,
      searchable: true,
      render: (l) => <CategoryBadge category={l.category} />,
    },
    {
      key: "difficulty",
      header: t("admin.level.difficulty"),
      sortable: true,
      sortValue: (l) => ["easy", "medium", "hard"].indexOf(l.difficulty),
      render: (l) => <DifficultyBadge difficulty={l.difficulty} />,
    },
    { key: "points", header: t("admin.level.points"), sortable: true, numeric: true },
    { key: "solves", header: t("admin.level.solves"), sortable: true, numeric: true },
    {
      key: "is_published",
      header: t("admin.published"),
      sortable: true,
      render: (l) => (
        <button
          type="button"
          className={`btn btn--small ${l.is_published ? "" : "btn--danger"}`}
          onClick={() => togglePublished(l)}
          aria-pressed={l.is_published}
        >
          {l.is_published ? t("admin.published") : t("admin.draft")}
        </button>
      ),
    },
    {
      key: "actions",
      header: <span className="visually-hidden">{t("common.edit")}</span>,
      render: (l) => (
        <div className={styles.actions}>
          <Link
            to={`/levels/${l.id}`}
            className="btn btn--icon btn--small"
            title={t("admin.preview")}
            aria-label={`${t("admin.preview")}: ${l.title}`}
          >
            <FontAwesomeIcon icon={faEye} />
          </Link>
          <Link to={`/admin/levels/${l.id}`} className="btn btn--icon btn--small" aria-label={`${t("common.edit")}: ${l.title}`}>
            <FontAwesomeIcon icon={faEdit} />
          </Link>
          <button
            type="button"
            className="btn btn--icon btn--small btn--danger"
            onClick={() => onDelete(l)}
            aria-label={`${t("common.delete")}: ${l.title}`}
          >
            <FontAwesomeIcon icon={faTrash} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <section className="card stack">
        <div className="row row--between">
          <h1 className="page-title">{t("admin.levels")}</h1>
          <Link to="/admin/levels/new" className="btn btn--primary btn--small">
            <FontAwesomeIcon icon={faPlus} aria-hidden="true" /> {t("admin.newLevel")}
          </Link>
        </div>
        <DataTable columns={columns} rows={data.items} initialSort={[{ key: "sort_order", dir: "asc" }]} />
      </section>
      {data.items.length > 1 ? <LevelOrder key={data.items.map((l) => l.id).join(",")} levels={data.items} /> : null}
    </>
  );
}
