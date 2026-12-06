import bcrypt from "bcryptjs";
import { getDB } from "../../db/database.js";
import { getLocalTime } from "../../utils/local-time.js";
import { logger } from "../../utils/logger.js";
import { issueTokens } from "./shared.js";

// POST /api/auth/set-password
export const setPassword = async (req, res) => {
  try {
    const db = await getDB();
    const { email, password, skipJobAlerts = false } = req.body;
    const user = await db.collection("users").findOne({ email });

    if (!user)
      return res.status(404).json({ status: 0, message: "Email not found" });
    if (!user.verified)
      return res
        .status(400)
        .json({
          status: 0,
          message: "Email not verified. Please verify your email first.",
        });
    if (user.passwordHash)
      return res
        .status(409)
        .json({
          status: 0,
          message: "Password already set. Use forgot-password to reset.",
        });

    const passwordHash = await bcrypt.hash(password, 12);

    const { accessToken, refreshToken } = issueTokens(user._id, email);
    const updateFields = {
      passwordHash,
      refreshToken,
      updatedAt: new Date().toISOString(),
    };

    if (skipJobAlerts) {
      updateFields["preferences.categories"] = null;
      updateFields["preferences.workModel"] = null;
      updateFields["preferences.experienceLevels"] = null;
      updateFields["preferences.alertTiming"] = null;
      updateFields.unsubscribe_at = getLocalTime();
    }

    const updateOperation = skipJobAlerts
      ? { $set: updateFields }
      : { $set: updateFields, $unset: { unsubscribe_at: "" } };

    await db.collection("users").updateOne({ email }, updateOperation);

    return res
      .status(200)
      .json({
        status: 1,
        message: "Account created successfully",
        data: {
          userId: user._id.toString(),
          email,
          accessToken,
          refreshToken,
          isSubscribed: !skipJobAlerts,
        },
      });
  } catch (error) {
    logger.error({ error }, "setPassword error");
    return res
      .status(500)
      .json({ status: 0, message: "Internal Server Error" });
  }
};
