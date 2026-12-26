import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";

/**
 * Checks FastAPI /health so the UI can distinguish between an offline backend,
 * a running backend awaiting Stage 4 TMDB credentials, and a fully configured API.
 */
export function useBackendHealth() {
  const [state, setState] = useState({
    status: "checking",
    data: null,
    error: "",
  });

  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, status: "checking", error: "" }));
    try {
      const data = await api.getHealth();
      setState({ status: "online", data, error: "" });
    } catch (err) {
      setState({
        status: "offline",
        data: null,
        error: err instanceof Error ? err.message : "Backend unreachable",
      });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    ...state,
    refresh,
  };
}
