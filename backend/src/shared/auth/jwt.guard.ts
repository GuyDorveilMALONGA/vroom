import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import type { JwtPayload } from './jwt-payload';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string>; user?: JwtPayload }>();
    const auth = req.headers['authorization'];

    if (!auth?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    }

    const token = auth.slice(7);
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });

    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as JwtPayload;
      req.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    }
  }
}
