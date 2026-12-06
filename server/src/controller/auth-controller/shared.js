import crypto from "crypto";
import jwt from "jsonwebtoken";
import {
  VALID_CATEGORIES,
  PREFERENCE_WORK_MODELS,
  PREFERENCE_EXPERIENCE_LEVELS,
} from "../../utils/job-filter-values.js";

export const generateOtp = () => crypto.randomInt(100000, 999999).toString();

// OTP expires 5 minutes from now
export const otpExpiresAt = () => Date.now() + 5 * 60 * 1000;

export const DEFAULT_PREFERENCES = {
  categories: [...VALID_CATEGORIES],
  workModel: [...PREFERENCE_WORK_MODELS],
  experienceLevels: [...PREFERENCE_EXPERIENCE_LEVELS],
  alertTiming: "Night",
};

export const issueTokens = (userId, email) => {
  const accessToken = jwt.sign(
    { userId: userId.toString(), email },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
  const refreshToken = jwt.sign(
    { userId: userId.toString(), email },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
  return { accessToken, refreshToken };
};
