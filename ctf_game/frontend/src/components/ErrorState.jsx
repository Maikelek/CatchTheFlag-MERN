import { useTranslation } from "react-i18next";
import { errorText } from "../lib/format";

export default function ErrorState({ error, onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="alert alert--error row row--between" role="alert">
      <span>{errorText(t, error)}</span>
      {onRetry ? (
        <button type="button" className="btn btn--small" onClick={onRetry}>
          {t("common.retry")}
        </button>
      ) : null}
    </div>
  );
}
