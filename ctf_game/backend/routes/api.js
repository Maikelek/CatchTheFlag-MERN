import { Router } from "express";
import * as admin from "../controllers/adminController.js";
import * as auth from "../controllers/authController.js";
import { leaderboard, player } from "../controllers/leaderboardController.js";
import { fileUpload } from "../lib/uploads.js";
import * as levels from "../controllers/levelController.js";
import * as profile from "../controllers/profileController.js";
import { isAdmin, isAuthenticated } from "../middleware/auth.js";
import { createLimiters } from "../middleware/rateLimits.js";

export function createApiRouter() {
  const { answerLimiter, emailLimiter, loginLimiter, profileLimiter, registerLimiter, tokenLimiter } = createLimiters();
  const router = Router();

  /* auth */
  router.post("/auth/login", loginLimiter, auth.login);
  router.post("/auth/logout", auth.logout);
  router.get("/auth/me", auth.me);
  router.post("/auth/register", registerLimiter, auth.register);
  router.post("/auth/verify-email", tokenLimiter, auth.verifyEmail);
  router.post("/auth/resend-verification", emailLimiter, auth.resendVerification);
  router.post("/auth/forgot-password", emailLimiter, auth.forgotPassword);
  router.post("/auth/reset-password", tokenLimiter, auth.resetPassword);

  /* game */
  router.get("/levels", isAuthenticated, levels.listLevels);
  router.get("/levels/:id", isAuthenticated, levels.getLevel);
  router.post("/levels/:id/answer", isAuthenticated, answerLimiter, levels.submitAnswer);
  router.post("/levels/:id/hint", isAuthenticated, levels.unlockHint);
  router.get("/levels/:id/files/:fileId", isAuthenticated, levels.downloadFile);
  router.get("/leaderboard", isAuthenticated, leaderboard);
  router.get("/players/:id", isAuthenticated, player);

  /* profile */
  router.get("/profile", isAuthenticated, profile.getProfile);
  router.put("/profile", isAuthenticated, profileLimiter, profile.updateProfile);

  /* admin */
  const adminRouter = Router();
  adminRouter.use(isAdmin);
  adminRouter.get("/stats", admin.stats);
  adminRouter.get("/export/results.csv", admin.exportResults);
  adminRouter.get("/audit", admin.auditLog);
  adminRouter.put("/levels/order", admin.reorderLevels);
  adminRouter.route("/levels").get(admin.listLevels).post(admin.createLevel);
  adminRouter.put("/levels/:id/published", admin.setPublished);
  adminRouter.post("/levels/:id/files", fileUpload("file"), admin.uploadLevelFile);
  adminRouter.delete("/levels/:id/files/:fileId", admin.deleteLevelFile);
  adminRouter.route("/levels/:id").get(admin.getLevel).put(admin.updateLevel).delete(admin.deleteLevel);
  adminRouter.route("/users").get(admin.listUsers).post(admin.createUser);
  adminRouter.route("/users/:id").get(admin.getUser).put(admin.updateUser).delete(admin.deleteUser);
  router.use("/admin", adminRouter);

  return router;
}
