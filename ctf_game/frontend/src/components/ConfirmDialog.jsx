import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import styles from "./ConfirmDialog.module.css";

const ConfirmContext = createContext(null);

/** `const confirm = useConfirm(); if (await confirm({ message })) …` – an accessible replacement for window.confirm. */
export function ConfirmProvider({ children }) {
  const { t } = useTranslation();
  const [request, setRequest] = useState(null);
  const confirmButton = useRef(null);
  const returnFocus = useRef(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        returnFocus.current = document.activeElement;
        setRequest({ ...options, resolve });
      }),
    []
  );

  const close = useCallback(
    (result) => {
      request?.resolve(result);
      setRequest(null);
      returnFocus.current?.focus?.();
    },
    [request]
  );

  useEffect(() => {
    if (!request) return undefined;
    confirmButton.current?.focus();
    const onKey = (e) => e.key === "Escape" && close(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [request, close]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request ? (
        <div className={styles.backdrop} onMouseDown={(e) => e.target === e.currentTarget && close(false)}>
          <div
            className={`card ${styles.dialog}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
          >
            <h2 id="confirm-title" className={styles.title}>
              {request.title || t("common.delete")}
            </h2>
            <p id="confirm-message">{request.message}</p>
            <div className={`row ${styles.actions}`}>
              <button type="button" className="btn" onClick={() => close(false)}>
                {t("common.cancel")}
              </button>
              <button
                type="button"
                ref={confirmButton}
                className={`btn ${request.danger === false ? "btn--primary" : "btn--danger"}`}
                onClick={() => close(true)}
              >
                {request.confirmLabel || t("common.delete")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
};
