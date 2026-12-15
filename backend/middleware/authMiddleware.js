import jwt from "jsonwebtoken";

export function requireAuth(...allowedRoles) {
  return (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || "";
      if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      const token = authHeader.slice(7).trim();
      if (!token) {
        return res.status(401).json({
          success: false,
          message: "Authentication token missing",
        });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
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
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token",
      });
    }
  };
}
