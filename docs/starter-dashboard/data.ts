export interface Weather {
  temperature: string;
  condition: string;
  high: string;
  low: string;
}

export interface PanelItem {
  label: string;
  detail: string;
}

export interface StarterDashboardData {
  greeting: string;
  weather: Weather;
  agenda: readonly PanelItem[];
  notes: readonly PanelItem[];
}

export const sampleDashboardData: StarterDashboardData = {
  greeting: "Good morning",
  weather: {
    temperature: "18 C",
    condition: "CLOUDY",
    high: "21 C",
    low: "14 C",
  },
  agenda: [
    { label: "09:00", detail: "Write the morning note" },
    { label: "12:30", detail: "Walk to the market" },
  ],
  notes: [
    { label: "PLANTS", detail: "Water the herbs" },
    { label: "LIBRARY", detail: "Closes at 17:00" },
  ],
};
