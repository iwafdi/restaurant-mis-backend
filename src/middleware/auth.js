import { verifyToken } from "../utils/jwt.js";

// Reads `Authorization: Bearer <token>`, verifies it, and attaches
// `req.user = { id, role }`. Rejects with 401 if missing/invalid.
export function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Missing or malformed token" });
  }

  try {
    const payload = verifyToken(token);
    req.user = { id: payload.id, role: payload.role, branchId: payload.branchId ?? null };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}
