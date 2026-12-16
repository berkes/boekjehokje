/**
 * Calendar component: the wrapper around super-calendar
 *
 * This is the actual wrapper around the third-party super-calendar
 * (@super-calendar/dom): it owns the ResourceTimeline configuration and uses
 * the helpers in utils.tsx to translate between our domain model and
 * super-calendar's shapes. The rest of the app only sees the CalendarView
 * container.
 */
import {
  type Resource,
  type ResourceEventArgs,
  ResourceTimeline,
} from "@super-calendar/dom";
import { Add } from "@mui/icons-material";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import { useTheme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useCalendar } from "../../hooks/useCalendar.ts";
import { usePendingActions } from "../../hooks/usePendingActions.ts";
import { useSession } from "../../hooks/useSession.tsx";
import { useClock, useOverlapsService } from "../../hooks/useServices.ts";
import { useRoomVisibility } from "../../hooks/useRoomVisibility.ts";
import {
  type Booking,
  type BookingUpdate,
  isSameDay,
  MissingCalendarScopeError,
  type NewBooking,
  type PendingAction,
  type PendingActionEvent,
  startOfDay,
  toCalendarResources,
  UNKNOWN_ROOM,
} from "../../services/index.ts";
import { PendingActionToasts } from "../PendingActionToasts.tsx";
import { BookingForm } from "./BookingForm.tsx";
import { BookingSidebar } from "./BookingSidebar.tsx";
import { CalendarToolbar } from "./CalendarToolbar.tsx";
import { SidebarShell } from "./SidebarShell.tsx";
import {
  applyMovedEvents,
  applyPendingActions,
  type BoardEvent,
  type BoardEventMeta,
  type CalendarResource,
  type CalendarRoom,
  CONFLICT_EVENT_BACKGROUND,
  CONFLICT_EVENT_BORDER,
  defaultSlotAt,
  EDITABLE_EVENT_BACKGROUND,
  findBooking,
  FREE_SLOT_BACKGROUND,
  FREE_SLOT_BORDER,
  FREE_SLOT_CONFLICT_BACKGROUND,
  FREE_SLOT_CONFLICT_BORDER,
  FREE_SLOT_PREVIEW_BACKGROUND,
  FREE_SLOT_PREVIEW_BORDER,
  FREE_SLOT_SELECTED_BACKGROUND,
  FREE_SLOT_SELECTED_BORDER,
  HOUR_HEIGHT_PX,
  markConflicts,
  type MovedEvent,
  READ_ONLY_EVENT_BACKGROUND,
  READ_ONLY_EVENT_BORDER,
  scrollWindowToHour,
  sweptRange,
  timeAtLaneY,
  toDomTheme,
  toEvents,
  toFreeSlotEvents,
  toPreviewEvent,
} from "./board.ts";
import { BUSINESS_END_HOUR, BUSINESS_START_HOUR } from "./freeSlots.ts";

/**
 * Root style of the board: it grows to its full content height and does
 * not scroll internally (overflow visible), so the window is the only
 * scroller — which also makes the app bar's hide-on-scroll work on the
 * board page, and lets the sticky room header stick to the viewport.
 */
const BOARD_STYLE: React.CSSProperties = {
  height: "auto",
  overflowY: "visible",
};

/**
 * Width of the time gutter on mobile: narrower than the library's default
 * 56px, so the room columns keep more of the narrow screen (issue #63)
 */
const MOBILE_GUTTER_WIDTH = 44;

/**
 * Business hours, highlighted on the board — not the limit of bookable
 * slots (those cover the whole day, issue #61)
 */
const BUSINESS_HOURS = () => ({
  start: BUSINESS_START_HOUR,
  end: BUSINESS_END_HOUR,
});

/**
 * Props for Calendar component
 */
export interface CalendarProps {
  /** Rooms with their bookings to display */
  rooms: CalendarRoom[];
  /** The day the board shows; switching it reloads the calendar */
  selectedDate: Date;
  /** Select another day (previous/next/today/quick buttons) */
  onSelectDate: (date: Date) => void;
  /** Queue a new booking as a pending action with undo (#36, form of #15) */
  onCreateBooking: (booking: NewBooking) => void;
  /** Queue the booking's update as a pending action with undo (#36, write of #14; also the persisted drag-to-move, #40) */
  onUpdateBooking: (booking: BookingUpdate) => void;
  /** Queue the booking's delete as a pending action with undo (#36) */
  onDeleteBooking: (booking: Booking) => void;
  /** Whether the collapsible navigation block is expanded (in-memory state, review of #63) */
  navOpen: boolean;
  /** Toggle the navigation block expanded/collapsed */
  onToggleNav: () => void;
  /** Rooms with a visible column, in display order (visibility lives in CalendarView, issue #60) */
  visibleRooms: CalendarRoom[];
  /** Canonical names of the hidden room columns */
  roomHidden: ReadonlySet<string>;
  /** Toggle a room column's visibility */
  onToggleRoom: (roomId: string) => void;
  /** Queued pending actions, rendered optimistically on the board while their undo window runs (issue #92) */
  pendingActions: readonly PendingAction[];
}

/**
 * What the sidebar shows: the details of a booking, or the booking form
 * pre-filled from a selected free slot
 */
type SidebarState = {
  mode: "details";
  booking: Booking;
} | {
  mode: "create";
  /** Current draft values, edited in the form */
  room: string;
  start: Date;
  end: Date;
  /** The free-slot block that was originally selected (room included), highlighted on the board */
  slot: { room: string; start: Date; end: Date };
} | {
  mode: "edit";
  /** The booking being edited; the form is prefilled from it */
  booking: Booking;
  /** Current draft values, edited in the form */
  room: string;
  start: Date;
  end: Date;
} | null;

/**
 * Event bar with the booking name. Own bookings get a green background;
 * others a muted grey one (issue #13); a booking overlapping another
 * booking of the room is red (issue #16). There are no action icons
 * (issue #63): pressing the bar is context-aware — own bookings open the
 * edit form, others open the details (see onPressBoardEvent).
 */
function BoardEventBar(
  { event }: ResourceEventArgs<BoardEventMeta>,
): React.JSX.Element {
  if (event.freeSlot) {
    return <FreeSlotBar event={event} />;
  }
  const booking = event.booking;
  if (!booking) {
    throw new Error("BoardEventBar got a non-booking event without freeSlot");
  }
  const editable = event.editable ?? false;
  const conflict = event.conflict === true;

  return (
    <Box
      title={booking.summary}
      data-booking-conflict={conflict ? "true" : undefined}
      sx={{
        height: "100%",
        p: "2px 6px",
        borderRadius: 0.5,
        overflow: "hidden",
        backgroundColor: conflict
          ? CONFLICT_EVENT_BACKGROUND
          : editable
          ? EDITABLE_EVENT_BACKGROUND
          : READ_ONLY_EVENT_BACKGROUND,
        border: conflict
          ? `1px solid ${CONFLICT_EVENT_BORDER}`
          : editable
          ? undefined
          : `1px solid ${READ_ONLY_EVENT_BORDER}`,
      }}
    >
      <Typography
        variant="body2"
        component="div"
        noWrap
        sx={{
          color: conflict
            ? "error.dark"
            : editable
            ? "text.primary"
            : "text.secondary",
        }}
      >
        {event.title}
      </Typography>
    </Box>
  );
}

/**
 * A free-slot block on the board: painted green with a plus icon and a
 * "Nu boeken" tooltip, marking it as a slot for booking (ADR-0006).
 * Pressing it (handled via onPressEvent) opens the booking form with the
 * block's exact range.
 */
function FreeSlotBar(
  { event }: { event: BoardEvent },
): React.JSX.Element {
  const selected = event.selected === true;
  const preview = event.preview === true;
  const disabled = event.disabled === true;
  const conflict = event.conflict === true;
  return (
    <Box
      title={conflict ? "Overlapt met een bestaande boeking" : "Nu boeken"}
      data-slot-selected={selected ? "true" : undefined}
      data-slot-preview={preview ? "true" : undefined}
      data-slot-disabled={disabled ? "true" : undefined}
      data-slot-conflict={conflict ? "true" : undefined}
      sx={{
        cursor: disabled ? "default" : undefined,
        opacity: disabled && !selected && !preview ? 0.45 : undefined,
        height: "100%",
        p: "2px 6px",
        borderRadius: 0.5,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        backgroundColor: conflict
          ? FREE_SLOT_CONFLICT_BACKGROUND
          : selected
          ? FREE_SLOT_SELECTED_BACKGROUND
          : preview
          ? FREE_SLOT_PREVIEW_BACKGROUND
          : FREE_SLOT_BACKGROUND,
        border: conflict
          ? `2px solid ${FREE_SLOT_CONFLICT_BORDER}`
          : selected
          ? `2px solid ${FREE_SLOT_SELECTED_BORDER}`
          : preview
          ? `2px solid ${FREE_SLOT_PREVIEW_BORDER}`
          : `1px dashed ${FREE_SLOT_BORDER}`,
        color: conflict ? "error.dark" : "success.dark",
      }}
    >
      <Add fontSize="inherit" />
      <Typography variant="caption" component="span" noWrap>
        {event.title}
      </Typography>
    </Box>
  );
}

/**
 * Calendar component
 * Maps rooms to super-calendar resources and bookings to board events, and
 * paints every bookable free slot as a green block (ADR-0006). Pressing a
 * booking is context-aware (issue #63): own bookings open the edit form
 * prefilled with the booking's values (which carries the delete button,
 * #14), others open their details in the sidebar. Pressing a free-slot
 * block, or pressing or dragging empty lane space, opens the booking
 * form in the same sidebar (issue #15).
 * Events whose range overlaps another booking of the room — existing
 * double bookings as well as the selected or previewed slot — are marked
 * red on the board, next to the form's overlap warning (issue #16).
 */
export function Calendar(
  {
    rooms,
    selectedDate,
    onSelectDate,
    onCreateBooking,
    onUpdateBooking,
    onDeleteBooking,
    navOpen,
    onToggleNav,
    visibleRooms,
    roomHidden,
    onToggleRoom,
    pendingActions,
  }: CalendarProps,
): React.JSX.Element {
  const [sidebarState, setSidebarState] = useState<SidebarState>(null);
  const [moved, setMoved] = useState<ReadonlyMap<string, MovedEvent>>(
    () => new Map(),
  );
  /**
   * The swept range while the user drags a new booking on an empty lane
   * (issue #49): previewed as a block on the board, marked red by
   * markConflicts when it overlaps an existing booking of the room
   */
  const [dragPreview, setDragPreview] = useState<
    {
      room: string;
      start: Date;
      end: Date;
    } | null
  >(null);
  /** Where the current create-drag started (room, lane top, time) */
  const dragStart = useRef<{ room: string; laneTop: number; at: Date } | null>(
    null,
  );

  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const clock = useClock();
  const overlaps = useOverlapsService();

  /**
   * Rooms with the queued pending actions applied: the board renders a
   * queued mutation optimistically while its undo window runs, and undo
   * (the queue empties) reverts it immediately (issue #92)
   */
  const projectedRooms = useMemo(
    () => applyPendingActions(rooms, pendingActions),
    [rooms, pendingActions],
  );
  /** The projected rooms with a visible column */
  const displayRooms = useMemo(
    () => projectedRooms.filter((room) => !roomHidden.has(room.canonicalName)),
    [projectedRooms, roomHidden],
  );

  /** Fresh data from Google Calendar discards local drag changes; so does the undo of a queued move (issue #92) */
  useEffect(() => {
    setMoved((prev) => prev.size === 0 ? prev : new Map());
  }, [rooms, pendingActions]);

  /**
   * On opening the overview or navigating to another day the board
   * remounts (the loading state swaps it out): scroll the window so the
   * start of business hours is at the top, not 00:00
   */
  useEffect(() => {
    scrollWindowToHour(BUSINESS_HOURS().start);
  }, []);

  // Rooms arrive in display order from the service (Unknown last, #72)
  const resources = useMemo(
    () => toCalendarResources(visibleRooms),
    [visibleRooms],
  );
  const domTheme = useMemo(() => toDomTheme(theme.palette), [theme.palette]);
  const formOpen = sidebarState?.mode === "create" ||
    sidebarState?.mode === "edit";
  const selectedSlot = sidebarState?.mode === "create"
    ? sidebarState.slot
    : null;
  const previewEvent = sidebarState?.mode === "create"
    ? toPreviewEvent(
      {
        room: sidebarState.room,
        start: sidebarState.start,
        end: sidebarState.end,
      },
      displayRooms,
      selectedSlot,
    )
    : null;
  /**
   * The booking being edited never counts as an overlap with itself
   * (issue #16)
   */
  const editedBookingId = sidebarState?.mode === "edit"
    ? sidebarState.booking.id
    : undefined;

  const dragPreviewEvent = useMemo(
    () =>
      dragPreview === null
        ? null
        : toPreviewEvent(dragPreview, displayRooms, selectedSlot),
    [dragPreview, displayRooms, selectedSlot],
  );

  const events = useMemo(
    () =>
      markConflicts(
        [
          ...applyMovedEvents(toEvents(displayRooms), moved),
          ...toFreeSlotEvents(
            displayRooms,
            selectedDate,
            clock.now(),
            selectedSlot,
          ).map((event) => ({ ...event, disabled: formOpen })),
          ...(previewEvent ? [previewEvent] : []),
          ...(dragPreviewEvent ? [dragPreviewEvent] : []),
        ],
        projectedRooms,
        overlaps,
        editedBookingId,
      ),
    [
      displayRooms,
      projectedRooms,
      moved,
      selectedDate,
      selectedSlot,
      previewEvent,
      dragPreviewEvent,
      formOpen,
      editedBookingId,
      clock,
      overlaps,
    ],
  );

  /**
   * Live conflict feedback while dragging a new range (issue #49):
   * super-calendar's ResourceTimeline has no selecting callback, so the
   * swept range is tracked here on pointer events and previewed as a
   * block; markConflicts paints it red on overlap. Never blocks: the
   * drag ends in the booking form as before.
   */
  const onBoardPointerDown = useCallback(
    (event: React.PointerEvent): void => {
      if (formOpen) return;
      // Presses on a booking bar or free-slot block are not create-drags
      if ((event.target as HTMLElement).closest("button")) return;
      const lane = (event.target as HTMLElement).closest("[data-resource-id]");
      if (!lane) return;
      const room = lane.getAttribute("data-resource-id");
      if (!room) return;
      const rect = lane.getBoundingClientRect();
      const dayStart = startOfDay(selectedDate);
      const at = timeAtLaneY(rect.top, event.clientY, dayStart, HOUR_HEIGHT_PX);
      dragStart.current = { room, laneTop: rect.top, at };
      setDragPreview({ room, start: at, end: at });
    },
    [formOpen, selectedDate],
  );

  const onBoardPointerMove = useCallback(
    (event: React.PointerEvent): void => {
      const start = dragStart.current;
      if (!start) return;
      const at = timeAtLaneY(
        start.laneTop,
        event.clientY,
        startOfDay(selectedDate),
        HOUR_HEIGHT_PX,
      );
      const range = sweptRange(start.at, at);
      setDragPreview({ room: start.room, start: range.start, end: range.end });
    },
    [selectedDate],
  );

  const endDragPreview = useCallback((): void => {
    dragStart.current = null;
    setDragPreview(null);
  }, []);

  /**
   * Open the sidebar with the booking belonging to the pressed event
   */
  const openSidebar = useCallback(
    (bookingId: string): void => {
      const booking = findBooking(projectedRooms, bookingId);
      if (booking) {
        setSidebarState({ mode: "details", booking });
      }
    },
    [projectedRooms],
  );

  /**
   * Context-aware press (issue #63): pressing a free-slot block opens the
   * booking form with exactly that block's range; pressing an own booking
   * opens the edit form prefilled with its values, pressing someone
   * else's booking opens its details (ADR-0004)
   */
  const onPressBoardEvent = useCallback(
    (event: BoardEvent): void => {
      // Free-slot blocks are disabled while the booking form is open
      if (event.freeSlot && formOpen) return;
      if (event.freeSlot) {
        setSidebarState({
          mode: "create",
          room: event.resourceId,
          start: event.freeSlot.start,
          end: event.freeSlot.end,
          slot: { room: event.resourceId, ...event.freeSlot },
        });
      } else if (event.booking) {
        const booking = event.booking;
        if (event.editable) {
          setSidebarState({
            mode: "edit",
            booking,
            room: booking.room,
            start: booking.start,
            end: booking.end,
          });
        } else {
          openSidebar(booking.id);
        }
      }
    },
    [openSidebar, formOpen],
  );

  /**
   * A click on empty lane space opens the booking form with the default
   * slot for that free slot (ADR-0006): starting at the whole hour or five
   * minutes after the preceding booking, ending five to the hour; a drag
   * opens it with the exact swept range
   */
  const onPressCell = useCallback(
    (at: Date, resource: Resource): void => {
      // While the booking form is open, clicks on the board do nothing:
      // the form keeps the user's edits
      if (formOpen) return;
      // The Unknown lane is not a real room: no booking form from it (#52)
      if (resource.id === UNKNOWN_ROOM) return;
      const roomBookings =
        projectedRooms.find((room) => room.canonicalName === resource.id)
          ?.bookings ??
          [];
      const slot = defaultSlotAt(at, roomBookings);
      setSidebarState({
        mode: "create",
        room: resource.id,
        start: slot.start,
        end: slot.end,
        slot: { room: resource.id, start: slot.start, end: slot.end },
      });
    },
    [projectedRooms, formOpen],
  );

  const onCreateEvent = useCallback(
    (start: Date, end: Date, resource: Resource): void => {
      if (formOpen) return;
      // The Unknown lane is not a real room: no booking form from it (#52)
      if (resource.id === UNKNOWN_ROOM) return;
      setSidebarState({
        mode: "create",
        room: resource.id,
        start,
        end,
        slot: { room: resource.id, start, end },
      });
    },
    [formOpen],
  );

  /**
   * The booking form's draft changed: update the form state, so the
   * board can highlight the selected slot and preview the draft
   */
  const handleDraftChange = useCallback(
    (draft: { room: string; start: Date; end: Date }): void => {
      setSidebarState((prev) =>
        prev?.mode === "create" || prev?.mode === "edit"
          ? { ...prev, room: draft.room, start: draft.start, end: draft.end }
          : prev
      );
    },
    [],
  );

  /**
   * Confirming the booking form queues the booking as a pending action
   * and closes the sidebar; the write happens after the undo delay
   * (issue #36). With a booking id the form edits that booking, without
   * it creates one.
   */
  const handleFormSubmit = useCallback(
    (booking: NewBooking, bookingId?: string): void => {
      if (bookingId === undefined) {
        onCreateBooking(booking);
      } else {
        onUpdateBooking({ ...booking, id: bookingId });
      }
      setSidebarState(null);
    },
    [onCreateBooking, onUpdateBooking],
  );

  /**
   * The delete button of the edit form queues the booking's delete
   * without confirmation and closes the sidebar; the write happens after
   * the undo delay, with a toast to undo it meanwhile (issue #36)
   */
  const handleDeleteBooking = useCallback(
    (booking: Booking): void => {
      onDeleteBooking(booking);
      setSidebarState(null);
    },
    [onDeleteBooking],
  );

  /**
   * Own bookings can be moved and resized on the board, others snap back.
   * The drop is applied locally right away (the board previews the move)
   * and queued as an update through the pending actions, so the move is
   * written to the calendar source via updateBooking and can be undone
   * meanwhile (issue #40, on the write path of #14/#36). The drop lane
   * retargets the room, so cross-room moves persist too. When the write
   * settles — performed or failed — the board reloads and the local move
   * is discarded, so a failed write rolls the board back to the fetched
   * state while the failed toast surfaces the error.
   */
  const onDragEvent = (
    event: BoardEvent,
    start: Date,
    end: Date,
    resource: Resource,
  ): void | boolean => {
    if (event.freeSlot || !event.booking || !event.editable) return false;
    const booking = event.booking;
    setMoved((prev) => {
      const next = new Map(prev);
      next.set(booking.id, { start, end, resourceId: resource.id });
      return next;
    });
    onUpdateBooking({
      id: booking.id,
      room: resource.id,
      booker: booking.booker ?? "",
      contact: booking.contact ?? "",
      start,
      end,
    });
    return true;
  };

  /**
   * Room column header: the short name with the description as subtitle,
   * the full description as tooltip. Overflow is clipped by the header
   * cell, so long descriptions need no manual truncation.
   */
  const renderResourceHeader = useCallback(
    (resource: Resource): React.JSX.Element => {
      // The board is always fed service-shaped CalendarResources, so the
      // library's generic Resource is one of ours (issue #71)
      const { title, description } = resource as CalendarResource;
      return (
        <Box
          title={description}
          sx={{ width: "100%", overflow: "hidden", px: 0.5 }}
        >
          <Typography
            variant="body2"
            component="div"
            noWrap
            sx={{ fontWeight: 600 }}
          >
            {title}
          </Typography>
          <Typography
            variant="caption"
            component="div"
            noWrap
            sx={{ display: { xs: "none", sm: "block" } }}
          >
            {description}
          </Typography>
        </Box>
      );
    },
    [],
  );

  const detailsBooking = sidebarState?.mode === "details"
    ? sidebarState.booking
    : null;
  const selectedRoom = detailsBooking
    ? projectedRooms.find((room) => room.canonicalName === detailsBooking.room)
    : undefined;

  const sidebar = sidebarState === null
    ? null
    : sidebarState.mode === "details"
    ? <BookingSidebar booking={sidebarState.booking} room={selectedRoom} />
    : (
      <BookingForm
        rooms={rooms}
        booking={sidebarState.mode === "edit"
          ? sidebarState.booking
          : undefined}
        initialRoom={sidebarState.room}
        initialStart={sidebarState.start}
        initialEnd={sidebarState.end}
        onDraftChange={handleDraftChange}
        onSubmit={handleFormSubmit}
        onDelete={sidebarState.mode === "edit"
          ? () => handleDeleteBooking(sidebarState.booking)
          : undefined}
      />
    );

  const sidebarTitle = sidebarState === null
    ? ""
    : sidebarState.mode === "details"
    ? `${
      sidebarState.booking.booker || sidebarState.booking.summary
    } — ${sidebarState.booking.room}`
    : sidebarState.mode === "edit"
    ? "Boeking bewerken"
    : "Nieuwe boeking";

  const closeSidebar = (): void => setSidebarState(null);

  const sidebarShell = (
    <SidebarShell
      open={sidebarState !== null}
      title={sidebarTitle}
      onClose={closeSidebar}
    >
      {sidebar}
    </SidebarShell>
  );

  const boardSlotStyles = useMemo(
    () => ({
      // On mobile the time gutter is narrower, so the room columns keep
      // more of the narrow screen (issue #63)
      ...(isDesktop ? {} : {
        corner: { width: MOBILE_GUTTER_WIDTH },
        timeAxis: { width: MOBILE_GUTTER_WIDTH },
      }),
    }),
    [isDesktop],
  );

  const calendar = (
    <React.Fragment>
      <CalendarToolbar
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        clock={clock}
        open={navOpen}
        onToggleOpen={onToggleNav}
        rooms={rooms}
        roomHidden={roomHidden}
        onToggleRoom={onToggleRoom}
      />
      <Box
        onPointerDown={onBoardPointerDown}
        onPointerMove={onBoardPointerMove}
        onPointerUp={endDragPreview}
        onPointerCancel={endDragPreview}
      >
        <ResourceTimeline<BoardEventMeta>
          orientation="vertical"
          date={selectedDate}
          businessHours={BUSINESS_HOURS}
          resources={resources}
          events={events}
          theme={domTheme}
          style={BOARD_STYLE}
          styles={boardSlotStyles}
          showNowIndicator
          renderEvent={BoardEventBar}
          renderResourceHeader={renderResourceHeader}
          onPressEvent={onPressBoardEvent}
          onDragEvent={onDragEvent}
          onPressCell={onPressCell}
          onCreateEvent={onCreateEvent}
        />
      </Box>
    </React.Fragment>
  );

  if (isDesktop) {
    return (
      <Stack direction="row" spacing={2}>
        <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
          {calendar}
        </Stack>
        {sidebarShell}
      </Stack>
    );
  } else {
    return (
      <Stack spacing={1}>
        {calendar}
        {sidebarShell}
      </Stack>
    );
  }
}

/**
 * Calendar view component
 * Fetches rooms with their bookings through the calendar service (from the
 * service tree, via the useCalendar hook) and renders the calendar with
 * loading, error and empty states
 */
export function CalendarView(): React.JSX.Element {
  const { load, rooms, isLoading, error } = useCalendar();
  const { login } = useSession();
  const clock = useClock();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const [selectedDate, setSelectedDate] = useState(() => clock.now());
  // Room visibility lives here (not in Calendar) so a performed create
  // can reveal the booked room's column (issue #60)
  const {
    rooms: visibleRooms,
    hidden: hiddenRooms,
    toggle: toggleRoom,
  } = useRoomVisibility(rooms);
  /** Queued creates by action id, so a performed create can reveal its room and day (#60) */
  const pendingCreates = useRef(new Map<string, NewBooking>());
  /**
   * The collapsible navigation block starts open on desktop and closed
   * on mobile; the state lives in memory only and survives the board's
   * loading remounts (review of #63)
   */
  const [navOpen, setNavOpen] = useState(isDesktop);

  /**
   * (Re)load the board whenever the selected day changes: on mount and
   * when the user switches days (previous/next/today/quick buttons)
   */
  useEffect(() => {
    load(selectedDate);
  }, [load, selectedDate]);

  /**
   * Switch the day the board shows; selecting the day already shown does
   * not trigger a reload
   */
  const selectDate = useCallback((date: Date): void => {
    setSelectedDate((previous) => isSameDay(previous, date) ? previous : date);
  }, []);

  /**
   * Saving, updating or deleting a booking queues it on the pending
   * actions service (issue #36): the write is delayed so it can be
   * undone from the toast, and the board reloads once the action
   * settles. A performed create additionally reveals the booked room's
   * column (when hidden) and switches the board to the booked day when
   * it differs from the shown day (issue #60); the day switch reloads
   * through the normal day-change effect.
   */
  const onSettled = useCallback(
    (event: PendingActionEvent): void => {
      const booking = pendingCreates.current.get(event.action.id);
      pendingCreates.current.delete(event.action.id);
      if (
        event.type === "performed" && event.action.kind === "create" &&
        booking
      ) {
        if (hiddenRooms.has(booking.room)) {
          toggleRoom(booking.room);
        }
        if (!isSameDay(booking.start, selectedDate)) {
          selectDate(booking.start);
        } else {
          void load(selectedDate);
        }
      } else {
        void load(selectedDate);
      }
    },
    [load, selectedDate, selectDate, hiddenRooms, toggleRoom],
  );

  const {
    queueCreate,
    queueUpdate,
    queueDelete,
    undo,
    toast,
    dismissToast,
    pendingCount,
    pendingActions,
    delayMs,
  } = usePendingActions({ onSettled });

  const createBooking = useCallback(
    (booking: NewBooking): void => {
      const action = queueCreate(booking);
      pendingCreates.current.set(action.id, booking);
    },
    [queueCreate],
  );

  const updateBooking = useCallback(
    (booking: BookingUpdate): void => {
      queueUpdate(booking);
    },
    [queueUpdate],
  );

  const deleteBooking = useCallback(
    (booking: Booking): void => {
      queueDelete(booking);
    },
    [queueDelete],
  );

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          py: 4,
          gap: 2,
        }}
      >
        <CircularProgress />
        <Typography>Laden...</Typography>
      </Box>
    );
  }

  if (error) {
    // A 403 from the calendar source means the stored session lacks the
    // calendar scope (issue #37): prompt to log in again, which re-requests
    // the scope, instead of a plain retry
    const needsReLogin = error instanceof MissingCalendarScopeError;
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          py: 4,
          gap: 2,
        }}
      >
        <Typography color="error">
          {needsReLogin
            ? "Je sessie heeft niet de juiste rechten voor de agenda. Log opnieuw in."
            : `Fout: ${error.message}`}
        </Typography>
        {needsReLogin
          ? (
            <Button variant="contained" onClick={() => void login()}>
              Log opnieuw in
            </Button>
          )
          : (
            <Button variant="contained" onClick={() => load(selectedDate)}>
              Opnieuw proberen
            </Button>
          )}
      </Box>
    );
  }

  if (rooms.length === 0) {
    return (
      <Box sx={{ textAlign: "center", py: 4 }}>
        <Typography>Geen ruimtes gevonden.</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Calendar
        rooms={rooms}
        visibleRooms={visibleRooms}
        pendingActions={pendingActions}
        roomHidden={hiddenRooms}
        onToggleRoom={toggleRoom}
        selectedDate={selectedDate}
        onSelectDate={selectDate}
        onCreateBooking={createBooking}
        onUpdateBooking={updateBooking}
        onDeleteBooking={deleteBooking}
        navOpen={navOpen}
        onToggleNav={() => setNavOpen((previous) => !previous)}
      />
      <PendingActionToasts
        toast={toast}
        pendingCount={pendingCount}
        delayMs={delayMs}
        onUndo={undo}
        onDismiss={dismissToast}
      />
    </Box>
  );
}
