import { ApiError } from '../lib/sanitize.js';
import { SESSION_COOKIE_NAME, isAllowedRequestOrigin, parseCookies } from '../lib/oauth.js';
import { hasPermission } from '../models/schemas.js';
import { toPublicUser } from '../models/User.js';

export function attachAuth(models) {
  return async (req, _res, next) => {
    try {
      req.cookies = parseCookies(req.headers?.cookie);
      req.user = null;
      req.sessionToken = null;

      const rawToken = req.cookies[SESSION_COOKIE_NAME];
      if (!rawToken || !models?.sessions || !models?.users) {
        return next();
      }

      const session = await models.sessions.findValid(rawToken);
      if (!session) return next();

      const userDoc = await models.users.findById(session.userId);
      if (!userDoc) {
        await models.sessions.revoke(rawToken);
        return next();
      }

      req.user = toPublicUser(userDoc);
      req.sessionToken = rawToken;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'unauthenticated', 'Please sign in with Google to continue.'));
  }
  return next();
}

export function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'unauthenticated', 'Please sign in with Google to continue.'));
    }
    if (!hasPermission(req.user.role, permission)) {
      return next(new ApiError(403, 'forbidden', `Your role (${req.user.role}) does not allow "${permission}".`));
    }
    return next();
  };
}

export function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'unauthenticated', 'Please sign in with Google to continue.'));
    }
    if (req.user.role !== role) {
      return next(new ApiError(403, 'forbidden', `This action requires the "${role}" role.`));
    }
    return next();
  };
}

export function requireTrustedOrigin(env = process.env) {
  return (req, _res, next) => {
    if (!isAllowedRequestOrigin(req, env)) {
      return next(new ApiError(403, 'forbidden_origin', 'Request origin is not permitted.'));
    }
    return next();
  };
}
