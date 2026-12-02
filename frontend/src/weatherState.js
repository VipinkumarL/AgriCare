export function weatherReducer(state, action) {
  switch (action.type) {
    case "loading":
      return { status: "loading", candidates: [], data: null, error: "" };
    case "selection_required":
      return { status: "selection_required", candidates: action.candidates, data: null, error: "" };
    case "success":
      return { status: "success", candidates: [], data: action.data, error: "" };
    case "error":
      return { status: "error", candidates: [], data: null, error: action.error };
    case "idle":
      return { status: "idle", candidates: [], data: null, error: "" };
    default:
      return state;
  }
}

export const initialWeatherState = { status: "idle", candidates: [], data: null, error: "" };
