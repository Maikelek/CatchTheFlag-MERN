import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import Loading from "../../components/Loading";
import styles from "./AuthCard.module.css";

export default function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState("pending");
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return; // StrictMode runs effects twice; the token is single-use
    sent.current = true;
    api
      .post("/auth/verify-email", { token })
      .then(() => setState("ok"))
      .catch(() => setState("failed"));
  }, [token]);

  return (
    <div className={`page page--narrow card ${styles.card}`}>
      <h1 className={styles.title}>{t("auth.verifyTitle")}</h1>
      {state === "pending" ? <Loading inline /> : null}
      {state === "ok" ? (
        <p className="alert alert--success" role="status">
          {t("auth.verified")}
        </p>
      ) : null}
      {state === "failed" ? (
        <p className="alert alert--error" role="alert">
          {t("auth.verifyFailed")}
        </p>
      ) : null}
      {state !== "pending" ? (
        <Link to="/login" className="btn btn--primary">
          {t("auth.loginButton")}
        </Link>
      ) : null}
    </div>
  );
}
