/**
 * Preferences service
 *
 * Implements the PreferencesPort: the user preferences the app keeps in
 * localStorage (never business data) - the booker name and contact the
 * bookings carry (issue #18), the booking form's last-used contact, the
 * hidden room columns and the selected personal agenda. The service owns the storage keys, the
 * serialization and the validation; the injected key-value store
 * repository stays dumb and only stores what it is handed.
 */

import type { KeyValueStorePort } from "./KeyValueStorePort.ts";
import type { PreferencesPort } from "./PreferencesPort.ts";

/** Storage key for the booker name used on bookings */
const BOOKER_NAME_STORAGE_KEY = "boekjehokje_booker_name";

/** Storage key for the last-used booker contact */
const BOOKER_CONTACT_STORAGE_KEY = "boekjehokje_booker_contact";

/** Storage key for the set of hidden room ids */
const HIDDEN_ROOMS_STORAGE_KEY = "boekjehokje_hidden_rooms";

/** Storage key for the Digitale Werkplaats membership declaration (#43) */
const IN_DIGITALE_WERKPLATS_STORAGE_KEY = "boekjehokje_in_digitale_werkplaats";

const PERSONAL_AGENDA_ID_STORAGE_KEY = "boekjehokje_personal_agenda_id";

/**
 * The dependencies of the preferences service, passed in on creation
 */
export interface PreferencesServiceDeps {
  /** The key-value store repository to persist through */
  store: KeyValueStorePort;
}

/**
 * Preferences service
 */
export class PreferencesService implements PreferencesPort {
  private store: KeyValueStorePort;

  /**
   * Create a new preferences service
   *
   * @param deps - The injected dependency: the key-value store repository
   */
  constructor(deps: PreferencesServiceDeps) {
    this.store = deps.store;
  }

  /**
   * The booker name used on bookings. Missing or invalid data yields an
   * empty name (the Google profile name is the caller's fallback).
   */
  getBookerName(): string {
    return this.getString(BOOKER_NAME_STORAGE_KEY);
  }

  /**
   * Store the booker name used on bookings
   */
  saveBookerName(name: string): void {
    this.saveString(BOOKER_NAME_STORAGE_KEY, name);
  }

  /**
   * The last-used booker contact. Missing or invalid data yields an
   * empty contact. Storage failures are non-essential for preferences:
   * they are logged and swallowed, the preference is simply not kept.
   */
  getBookerContact(): string {
    return this.getString(BOOKER_CONTACT_STORAGE_KEY);
  }

  /**
   * Store the last-used booker contact
   */
  saveBookerContact(contact: string): void {
    this.saveString(BOOKER_CONTACT_STORAGE_KEY, contact);
  }

  /**
   * The hidden room ids. Missing or invalid data yields null, so the
   * caller can apply its own default; a stored empty array yields an
   * empty set (the user explicitly unhid every room).
   */
  getHiddenRooms(): ReadonlySet<string> | null {
    const serialized = this.read(HIDDEN_ROOMS_STORAGE_KEY);
    if (serialized === null) {
      return null;
    }
    try {
      const parsed: unknown = JSON.parse(serialized);
      if (!Array.isArray(parsed)) {
        return null;
      }
      return new Set(
        parsed.filter((id): id is string => typeof id === "string"),
      );
    } catch {
      return null;
    }
  }

  /**
   * Store the hidden room ids
   */
  saveHiddenRooms(hidden: ReadonlySet<string>): void {
    this.write(
      HIDDEN_ROOMS_STORAGE_KEY,
      JSON.stringify([...hidden]),
    );
  }

  /**
   * The Digitale Werkplaats membership declaration (self-declared, issue
   * #43). Missing or invalid data yields false (the default: off)
   */
  getInDigitaleWerkplaats(): boolean {
    const serialized = this.read(IN_DIGITALE_WERKPLATS_STORAGE_KEY);
    if (serialized === null) {
      return false;
    }
    try {
      const parsed: unknown = JSON.parse(serialized);
      return parsed === true;
    } catch {
      return false;
    }
  }

  /**
   * Store the Digitale Werkplaats membership declaration
   */
  saveInDigitaleWerkplaats(inDigitaleWerkplaats: boolean): void {
    this.write(
      IN_DIGITALE_WERKPLATS_STORAGE_KEY,
      JSON.stringify(inDigitaleWerkplaats),
    );
  }

  getPersonalAgendaId(): string | null {
    const serialized = this.read(PERSONAL_AGENDA_ID_STORAGE_KEY);
    if (serialized === null) {
      return null;
    }
    try {
      const parsed: unknown = JSON.parse(serialized);
      return typeof parsed === "string" && parsed.trim() !== "" ? parsed : null;
    } catch {
      return null;
    }
  }

  savePersonalAgendaId(agendaId: string | null): void {
    this.write(
      PERSONAL_AGENDA_ID_STORAGE_KEY,
      JSON.stringify(agendaId?.trim() || null),
    );
  }

  /**
   * Read a string preference: the stored JSON string, or "" when missing
   * or invalid
   */
  private getString(key: string): string {
    const serialized = this.read(key);
    if (serialized === null) {
      return "";
    }
    try {
      const parsed: unknown = JSON.parse(serialized);
      return typeof parsed === "string" ? parsed : "";
    } catch {
      return "";
    }
  }

  /**
   * Store a string preference as JSON
   */
  private saveString(key: string, value: string): void {
    this.write(key, JSON.stringify(value));
  }

  /**
   * Read through the store repository, swallowing storage failures
   * (non-essential for preferences)
   */
  private read(key: string): string | null {
    try {
      return this.store.read(key);
    } catch (error) {
      console.error("Failed to read the preference:", error);
      return null;
    }
  }

  /**
   * Write through the store repository, swallowing storage failures
   * (non-essential for preferences)
   */
  private write(key: string, value: string): void {
    try {
      this.store.write(key, value);
    } catch (error) {
      console.error("Failed to save the preference:", error);
    }
  }
}
