import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AccessTokenClaims {
  sub: string;
  tenant_id: string;
  evento_id: string;
  session_id: string;
  /** 'room' = acceso directo; 'waitroom_admit' = token de admisión desde cola. */
  scope: 'room' | 'waitroom_admit';
}

/**
 * Valida JWT emitidos por Laravel o por el propio servicio (cola virtual).
 */
export class AuthTokenService {
  verify(accessToken: string): AccessTokenClaims {
    const decoded = jwt.verify(accessToken, env.jwtSecret) as AccessTokenClaims;
    if (!decoded.tenant_id || !decoded.evento_id || !decoded.session_id) {
      throw new Error('Token incompleto');
    }
    return decoded;
  }

  signWaitroomAdmission(claims: Omit<AccessTokenClaims, 'scope'>): string {
    return jwt.sign({ ...claims, scope: 'waitroom_admit' }, env.jwtSecret, {
      expiresIn: '5m',
    });
  }
}
