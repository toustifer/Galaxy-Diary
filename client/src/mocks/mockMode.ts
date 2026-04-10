import { seededEntries } from "./seedEntries";

export const mockModeEnabled = import.meta.env.VITE_MOCK_MODE === "true";

export const mockModeEntries = mockModeEnabled ? seededEntries : [];
