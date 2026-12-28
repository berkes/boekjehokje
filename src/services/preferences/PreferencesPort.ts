/**
 * Preferences port (input port of the preferences service)
 *
 * The user preferences the app keeps on the user's own device (never
 * business data): the booker name and contact the bookings carry (issue
 * #18), the set of hidden room columns and the selected personal agenda. The
 * port speaks domain language;
 * persistence goes through the KeyValueStorePort repository.
 */
export interface PreferencesPort {
  /**
   * The booker name the app uses for bookings (issue #18), or "" when none
   * was stored — then the Google profile name is the fallback
   */
  getBookerName(): string;
  /** Store the booker name the app uses for bookings */
  saveBookerName(name: string): void;
  /**
   * The last-used booker contact of the booking form, or "" when none was
   * stored
   */
  getBookerContact(): string;
  /** Store the last-used booker contact */
  saveBookerContact(contact: string): void;
  /**
   * The canonical names of the hidden room columns, or null when nothing
   * (valid) was stored yet — the caller then applies its own default
   */
  getHiddenRooms(): ReadonlySet<string> | null;
  /** Store the set of hidden room columns */
  saveHiddenRooms(hidden: ReadonlySet<string>): void;
  /**
   * Whether the user declared themselves a member of the Digitale
   * Werkplaats (issue #43) — self-declared, never verified. Default off
   */
  getInDigitaleWerkplaats(): boolean;
  /** Store the Digitale Werkplaats membership declaration */
  saveInDigitaleWerkplaats(inDigitaleWerkplaats: boolean): void;
  getPersonalAgendaId(): string | null;
  savePersonalAgendaId(agendaId: string | null): void;
}
