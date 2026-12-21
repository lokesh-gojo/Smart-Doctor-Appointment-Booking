import jwt from "jsonwebtoken";

export function requireAuth(...allowedRoles) {
  return (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || "";
      let token = "";

      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.slice(7).trim();
      } else if (typeof req.query?.token === "string" && req.query.token.trim()) {
        // Supports browser EventSource SSE connections that cannot set Authorization headers
        token = req.query.token.trim();
      }

      if (!token) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded.purpose === "staff_handoff") {
        return res.status(401).json({
          success: false,
          message: "Handoff code cannot be used as an API token",
        });
      }
      req.auth = {
        sub: decoded.sub,
        role: decoded.role,
      };

      if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: insufficient role permissions",
        });
      }

      return next();
    } catch {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token",
      });
    }
  };
}
