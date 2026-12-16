/**
 * React hook for pending actions (the undo feature, issue #36)
 *
 * The React bridge to the pending actions service: it queues booking
 * writes through the service (from the service tree, via
 * usePendingActionsService) and manages the service's events as React
 * state — the latest event for the toast and the number of pending
 * actions (which also guards window closing while actions are queued).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Booking,
  BookingUpdate,
  NewBooking,
  PendingAction,
  PendingActionEvent,
} from "../services/index.ts";
import { usePendingActionsService } from "./useServices.ts";

/**
 * Options for the usePendingActions hook
 */
export interface UsePendingActionsOptions {
  /**
   * Called when a queued action settled — performed or failed — because
   * the board then needs a reload
   */
  onSettled?: (event: PendingActionEvent) => void;
}

/**
 * The toast to show: the latest pending action event, and whether it is
 * still open (result toasts auto-hide and can be dismissed)
 */
export interface ActionToast {
  event: PendingActionEvent;
  open: boolean;
  /**
   * For a queued event: when the action is performed (ms since epoch), so
   * the toast can count down the remaining seconds; null for results
   */
  expiresAt: number | null;
}

/**
 * Return type for the usePendingActions hook
 */
export interface UsePendingActionsReturn {
  /** Queue a create; it is written after the delay, unless undone. Returns the queued action */
  queueCreate: (booking: NewBooking) => PendingAction;
  /** Queue an update; it is written after the delay, unless undone. Returns the queued action */
  queueUpdate: (booking: BookingUpdate) => PendingAction;
  /** Queue a delete; it is written after the delay, unless undone. Returns the queued action */
  queueDelete: (booking: Booking) => PendingAction;
  /** Undo: cancel every pending action */
  undo: () => void;
  /** The toast to show for the latest pending action event */
  toast: ActionToast | null;
  /** Dismiss the toast */
  dismissToast: () => void;
  /** How many actions are currently queued */
  pendingCount: number;
  /** The actions currently queued, with their payloads (rendered optimistically on the board, issue #92) */
  pendingActions: PendingAction[];
  /** The delay after which a queued action is performed (from the service) */
  delayMs: number;
}

/**
 * Custom hook for the pending actions service: subscribes to its events,
 * keeps the latest event and the pending count as React state, and
 * guards window closing while actions are still queued (issue #36: the
 * browser's beforeunload alert lets the user choose to stay).
 */
export function usePendingActions(
  options: UsePendingActionsOptions = {},
): UsePendingActionsReturn {
  const service = usePendingActionsService();
  const [event, setEvent] = useState<PendingActionEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [queuedAt, setQueuedAt] = useState<number | null>(null);
  const onSettledRef = useRef(options.onSettled);

  useEffect(() => {
    onSettledRef.current = options.onSettled;
  }, [options.onSettled]);

  useEffect(() => {
    setPendingCount(service.pending().length);
    setPendingActions(service.pending());
    const unsubscribe = service.subscribe((next) => {
      setEvent(next);
      setDismissed(false);
      setQueuedAt(next.type === "queued" ? Date.now() : null);
      setPendingCount(service.pending().length);
      setPendingActions(service.pending());
      if (next.type === "performed" || next.type === "failed") {
        onSettledRef.current?.(next);
      }
    });
    return unsubscribe;
  }, [service]);

  /**
   * While actions are queued, closing the window asks for confirmation:
   * the beforeunload handler prevents the default and the browser shows
   * its alert (issue #36)
   */
  useEffect(() => {
    if (pendingCount === 0) {
      return;
    }
    const handler = (event: Event): void => {
      event.preventDefault();
    };
    globalThis.addEventListener("beforeunload", handler);
    return () => globalThis.removeEventListener("beforeunload", handler);
  }, [pendingCount]);

  const queueCreate = useCallback(
    (booking: NewBooking): PendingAction => service.queueCreate(booking),
    [service],
  );

  const queueUpdate = useCallback(
    (booking: BookingUpdate): PendingAction => service.queueUpdate(booking),
    [service],
  );

  const queueDelete = useCallback(
    (booking: Booking): PendingAction => service.queueDelete(booking),
    [service],
  );

  const undo = useCallback((): void => {
    service.cancelAll();
  }, [service]);

  const dismissToast = useCallback((): void => {
    setDismissed(true);
  }, []);

  return {
    queueCreate,
    queueUpdate,
    queueDelete,
    undo,
    toast: event === null ? null : {
      event,
      open: !dismissed,
      expiresAt: event.type === "queued" && queuedAt !== null
        ? queuedAt + service.delayMs
        : null,
    },
    dismissToast,
    pendingCount,
    pendingActions,
    delayMs: service.delayMs,
  };
}
