import { useCallback, useEffect, useState } from "react";
import {
  type CalendarAgenda,
  CalendarApiError,
  SessionExpiredError,
} from "../services/index.ts";
import { useCalendarService } from "./useServices.ts";
import { useSession } from "./useSession.tsx";

export interface UseCalendarAgendasReturn {
  agendas: CalendarAgenda[];
  isLoading: boolean;
  error: Error | null;
  reload: () => Promise<void>;
}

export function useCalendarAgendas(): UseCalendarAgendasReturn {
  const calendar = useCalendarService();
  const { expireSession } = useSession();
  const [agendas, setAgendas] = useState<CalendarAgenda[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const reload = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      setAgendas(await calendar.getAgendas());
    } catch (caught: unknown) {
      if (
        caught instanceof SessionExpiredError ||
        (caught instanceof CalendarApiError && caught.statusCode === 401)
      ) {
        expireSession();
      } else {
        const result = caught instanceof Error
          ? caught
          : new Error(String(caught));
        console.error("Failed to load calendars:", result);
        setError(result);
      }
      setAgendas([]);
    } finally {
      setIsLoading(false);
    }
  }, [calendar, expireSession]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { agendas, isLoading, error, reload };
}
