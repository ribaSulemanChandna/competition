import type { Response } from 'express';

const subscribers = new Map<number, Set<Response>>();

export function subscribeUserEvents(userId: number, res: Response): () => void {
  let set = subscribers.get(userId);
  if (!set) {
    set = new Set<Response>();
    subscribers.set(userId, set);
  }
  set.add(res);

  return () => {
    const current = subscribers.get(userId);
    if (!current) return;
    current.delete(res);
    if (current.size === 0) {
      subscribers.delete(userId);
    }
  };
}

export function emitUserEvent(
  userId: number,
  eventName: string,
  payload: Record<string, unknown>
): void {
  const set = subscribers.get(userId);
  if (!set || set.size === 0) return;

  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of set) {
    try {
      res.write(data);
    } catch {
      // Closed connection will clean up on close event
    }
  }
}
