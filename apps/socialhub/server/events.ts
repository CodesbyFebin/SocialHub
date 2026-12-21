import {randomUUID} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {Platform} from '../shared/schema.ts';

export interface DomainEvent {
  id: string;
  type: string;
  userId: string;
  data: Record<string, unknown>;
  at: number;
}

export type EventSink = (event: DomainEvent) => void;

/**
 * One place where domain events are recorded and fanned out.
 * The audit table (`events`) is the source of truth; webhook delivery is a sink,
 * so a failing webhook can never roll back a publish.
 */
export class EventBus {
  private sinks: EventSink[] = [];
  private readonly db: DatabaseSync;
  constructor(db: DatabaseSync) {
    this.db = db;
  }

  on(sink: EventSink) {
    this.sinks.push(sink);
    return this;
  }

  emit(type: string, userId: string, data: Record<string, unknown> = {}): DomainEvent {
    const event: DomainEvent = {id: randomUUID(), type, userId, data, at: Date.now()};
    const platform = typeof data.platform === 'string' ? (data.platform as Platform) : null;
    const detail = typeof data.message === 'string' ? data.message : JSON.stringify(data).slice(0, 480);
    try {
      this.db
        .prepare('INSERT INTO events VALUES(?,?,?,?,?,?)')
        .run(event.id, userId, type, platform, detail.slice(0, 500), event.at);
    } catch {
      /* audit write must never block the caller */
    }
    for (const sink of this.sinks) {
      try {
        sink(event);
      } catch {
        /* sinks are best effort */
      }
    }
    return event;
  }
}

export const EVENT_TYPES = [
  'post.created',
  'post.updated',
  'post.scheduled',
  'post.cancelled',
  'post.published',
  'post.failed',
  'publish.queued',
  'publish.succeeded',
  'publish.failed',
  'publish.retrying',
  'publish.unknown',
  'connection.connected',
  'connection.refreshed',
  'connection.revoked',
  'connection.paused',
  'webhook.test',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];
