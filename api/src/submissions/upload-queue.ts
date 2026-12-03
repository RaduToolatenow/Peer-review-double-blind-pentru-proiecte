import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Response } from 'express';
import { finalize, Observable } from 'rxjs';
import { AuthenticatedRequest } from '../auth/session.guard';
import { msg } from '../i18n/messages';

/** D-044: uploads waiting beyond the one that runs. */
const MAX_WAITING = 10;
const RETRY_AFTER_SECONDS = 60;

/**
 * D-044: one upload is read and cleaned at a time on the whole server, since cleaning one ZIP
 * takes up to ~150 MB of the free plan's 512 MB (measured 2026-12-03). Kept in memory, like the request limit (D-031).
 */
@Injectable()
export class UploadQueue {
  private running: string | null = null;
  private readonly waiting: { userId: string; start: () => void }[] = [];

  /** Resolves when the account's upload may run; 429 when it already has one, 503 when 10 wait. */
  async acquire(userId: string): Promise<void> {
    if (this.running === userId || this.waiting.some((w) => w.userId === userId)) {
      throw new HttpException(
        { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: msg('submissions.uploadInProgress'), error: 'Too Many Requests' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (this.running === null) {
      this.running = userId;
      return;
    }
    if (this.waiting.length >= MAX_WAITING) {
      throw new HttpException(
        { statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: msg('submissions.serverBusy'), error: 'Service Unavailable' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    await new Promise<void>((start) => this.waiting.push({ userId, start }));
  }

  /** Hands the slot to the next upload in order of arrival. */
  release(userId: string): void {
    if (this.running !== userId) return;
    const next = this.waiting.shift();
    this.running = next?.userId ?? null;
    next?.start();
  }
}

/**
 * D-044: put before FileInterceptor, so a waiting upload is not read yet and holds no memory;
 * the slot is freed when the route ends, with or without an error.
 */
@Injectable()
export class UploadSlot implements NestInterceptor {
  constructor(private readonly queue: UploadQueue) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const userId = context.switchToHttp().getRequest<AuthenticatedRequest>().user.id;
    try {
      await this.queue.acquire(userId);
    } catch (error) {
      if (error instanceof HttpException && error.getStatus() === HttpStatus.SERVICE_UNAVAILABLE) {
        context.switchToHttp().getResponse<Response>().setHeader('Retry-After', String(RETRY_AFTER_SECONDS));
      }
      throw error;
    }
    return next.handle().pipe(finalize(() => this.queue.release(userId)));
  }
}
