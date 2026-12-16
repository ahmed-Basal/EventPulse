import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Acquires a transaction-scoped PostgreSQL advisory lock on an Event aggregate
   * so concurrent RSVPs, waitlist promotions, paid seat holds, and capacity edits
   * serialize cleanly without deadlocks.
   */
  async acquireEventLock(tx: Prisma.TransactionClient, eventId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`event:${eventId}`}))`;
  }
}
