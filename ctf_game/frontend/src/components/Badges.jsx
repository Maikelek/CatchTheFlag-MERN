import { useTranslation } from "react-i18next";

export function CategoryBadge({ category }) {
  const { t } = useTranslation();
  return <span className={`badge badge--${category}`}>{t(`categories.${category}`)}</span>;
}

export function DifficultyBadge({ difficulty }) {
  const { t } = useTranslation();
  return <span className={`badge badge--${difficulty}`}>{t(`difficulties.${difficulty}`)}</span>;
}
