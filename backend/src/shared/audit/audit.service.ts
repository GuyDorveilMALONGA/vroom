import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface AuditLogInput {
  type: string;
  actor_user_id?: string;
  target_type?: string;
  target_id?: string;
  payload?: Record<string, unknown>;
  ip?: string;
  user_agent?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: AuditLogInput): Promise<void> {
    await this.logWith(this.prisma, input);
  }

  async logWith(db: PrismaService | Prisma.TransactionClient, input: AuditLogInput): Promise<void> {
    await db.auditEvent.create({
      data: {
        type: input.type,
        actor_user_id: input.actor_user_id ?? null,
        target_type: input.target_type ?? null,
        target_id: input.target_id ?? null,
        payload: input.payload ?? null,
        ip: input.ip ?? null,
        user_agent: input.user_agent ?? null,
      },
    });
  }
}
