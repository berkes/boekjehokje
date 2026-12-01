/**
 * Pending action toasts
 *
 * The undo feature's feedback (issue #36): a snackbar per pending action
 * event — the queued message carries the "Ongedaan maken" action, and
 * the result (performed, failed, cancelled) follows in the same toast
 * once the delay has passed. All UI text is inline in Dutch. The queued
 * toast stays open until the action settles (approx. the delay); result
 * toasts auto-hide.
 */
import Alert from "@mui/material/Alert";
import type { AlertColor } from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import React, { useEffect, useState } from "react";
import { useSession } from "../hooks/index.ts";
import type { ActionToast } from "../hooks/usePendingActions.ts";
import {
  MissingCalendarScopeError,
  type PendingAction,
  type PendingActionEvent,
} from "../services/index.ts";

/**
 * Props for PendingActionToasts
 */
export interface PendingActionToastsProps {
  /** The toast to show: the latest pending action event and its open state */
  toast: ActionToast | null;
  /** How many actions are still queued; while > 0 the undo action shows */
  pendingCount: number;
  /** The pending-action delay from the service: the queued toast hides after it */
  delayMs: number;
  /** Undo: cancel every pending action */
  onUndo: () => void;
  /** Dismiss the toast */
  onDismiss: () => void;
}

/**
 * The queued message: the action is queued and will be performed soon
 */
function QueuedMessage(
  { action }: { action: PendingAction },
): React.JSX.Element {
  if (action.kind === "create") {
    return <>Boeking "{action.label}" wordt aangemaakt.</>;
  }
  if (action.kind === "update") {
    return <>Boeking "{action.label}" wordt bijgewerkt.</>;
  }
  return <>Boeking "{action.label}" wordt verwijderd.</>;
}

/**
 * The performed message: the write succeeded after the delay
 */
function PerformedMessage(
  { action }: { action: PendingAction },
): React.JSX.Element {
  if (action.kind === "create") {
    return <>Boeking "{action.label}" is aangemaakt.</>;
  }
  if (action.kind === "update") {
    return <>Boeking "{action.label}" is bijgewerkt.</>;
  }
  return <>Boeking "{action.label}" is verwijderd.</>;
}

/**
 * The failed message: the write threw, the error is shown. A missing
 * calendar scope (403, issue #37) gets a clear "log in again" message
 * instead of the raw API error
 */
function FailedMessage(
  { event }: { event: PendingActionEvent & { type: "failed" } },
): React.JSX.Element {
  const { action } = event;
  if (event.error instanceof MissingCalendarScopeError) {
    return (
      <>
        Boeking "{action.label}" is niet gelukt - log opnieuw in om boekingen te
        kunnen maken.
      </>
    );
  }
  const message = event.error instanceof Error
    ? event.error.message
    : String(event.error);
  if (action.kind === "create") {
    return <>Boeking "{action.label}" kan niet worden aangemaakt - {message}</>;
  }
  if (action.kind === "update") {
    return <>Boeking "{action.label}" kan niet worden bijgewerkt - {message}</>;
  }
  return <>Boeking "{action.label}" kan niet worden verwijderd - {message}</>;
}

/**
 * The cancelled message: undo removed the action before it was performed
 */
function CancelledMessage(
  { action }: { action: PendingAction },
): React.JSX.Element {
  if (action.kind === "create") {
    return <>Boeking "{action.label}" aanmaken is geannuleerd.</>;
  }
  if (action.kind === "update") {
    return <>Boeking "{action.label}" bijwerken is geannuleerd.</>;
  }
  return <>Boeking "{action.label}" verwijderen is geannuleerd.</>;
}

/**
 * The undo button for a queued action: clearly a button (outlined), with a
 * fill that grows from the left as the delay elapses, so the remaining
 * undo window is visible without any text (issue #36)
 */
function UndoButton(
  { expiresAt, delayMs, onClick }: {
    expiresAt: number;
    delayMs: number;
    onClick: () => void;
  },
): React.JSX.Element {
  const progress = () =>
    delayMs <= 0 ? 1 : Math.min(
      1,
      Math.max(0, (Date.now() - (expiresAt - delayMs)) / delayMs),
    );
  const [fill, setFill] = useState(progress);

  useEffect(() => {
    const tick = (): void => setFill(progress());
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [expiresAt, delayMs]);

  return (
    <Button
      variant="outlined"
      color="inherit"
      size="small"
      onClick={onClick}
      sx={{
        position: "relative",
        overflow: "hidden",
        textTransform: "none",
      }}
    >
      <Box component="span" sx={{ position: "relative", zIndex: 1 }}>
        Ongedaan maken
      </Box>
      <Box
        component="span"
        data-testid="undo-progress-fill"
        aria-hidden="true"
        style={{ width: `${fill * 100}%` }}
        sx={{
          position: "absolute",
          inset: 0,
          bgcolor: "currentColor",
          opacity: 0.25,
          transition: "width 250ms linear",
          pointerEvents: "none",
        }}
      />
    </Button>
  );
}

/**
 * The severity of an event's toast
 */
function severityOf(event: PendingActionEvent): AlertColor {
  if (event.type === "performed") return "success";
  if (event.type === "failed") return "error";
  return "info";
}

/**
 * The toast for the latest pending action event, with the undo action
 * while actions are still queued (issue #36)
 */
export function PendingActionToasts(
  { toast, pendingCount, delayMs, onUndo, onDismiss }: PendingActionToastsProps,
): React.JSX.Element | null {
  const { login } = useSession();
  if (toast === null) {
    return null;
  }
  const { event } = toast;
  const queued = event.type === "queued";
  // A 403 means the stored session lacks the calendar scope (issue #37):
  // the failed toast offers the re-login path, which re-requests the scope
  const needsReLogin = event.type === "failed" &&
    event.error instanceof MissingCalendarScopeError;

  return (
    <Snackbar
      open={toast.open}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      autoHideDuration={queued ? delayMs : 6000}
      onClose={(_, reason) => {
        if (reason !== "clickaway") onDismiss();
      }}
    >
      <Alert
        severity={severityOf(event)}
        onClose={queued ? undefined : onDismiss}
        action={needsReLogin
          ? (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              onClick={() => void login()}
            >
              Log opnieuw in
            </Button>
          )
          : pendingCount > 0
          ? (
            queued && toast.expiresAt !== null
              ? (
                <UndoButton
                  expiresAt={toast.expiresAt}
                  delayMs={delayMs}
                  onClick={onUndo}
                />
              )
              : (
                <Button
                  variant="outlined"
                  color="inherit"
                  size="small"
                  onClick={onUndo}
                >
                  Ongedaan maken
                </Button>
              )
          )
          : undefined}
      >
        {event.type === "queued" && <QueuedMessage action={event.action} />}
        {event.type === "performed" && (
          <PerformedMessage action={event.action} />
        )}
        {event.type === "failed" && <FailedMessage event={event} />}
        {event.type === "cancelled" && (
          <CancelledMessage action={event.action} />
        )}
      </Alert>
    </Snackbar>
  );
}
