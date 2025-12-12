export interface RiskScores {
  accident_risk: string;
  crime_risk: string;
  crowd_anomaly: string;
  environmental_risk: string;
}

export interface TimelineEvent {
  time: string;
  risk_score: number;
  factor: string;
}

export interface WeatherContext {
  temp: string;
  condition: string;
  visibility: string;
}

export interface SmartNotification {
  message: string;
  type: 'weather' | 'crowd' | 'accident' | 'infrastructure';
  priority: 'high' | 'medium' | 'low';
}

export interface GuardianResponse {
  risk_scores: RiskScores;
  explanations: string[];
  preventive_actions: string[];
  safe_route_suggestion: string;
  public_friendly_summary: string;
  timeline: TimelineEvent[];
  daily_digest: string;
  weather_context: WeatherContext;
  smart_notifications: SmartNotification[];
}

export interface AnalysisRequest {
  text: string;
  image?: File | null;
  context?: {
    time?: string;
    weather?: string;
  };
}

export interface CommunityReport {
  id: string;
  type: 'pothole' | 'flooding' | 'suspicious' | 'roadblock' | 'other';
  description: string;
  location: { lat: number; lng: number };
  timestamp: string;
  severity: 'low' | 'medium' | 'high';
  verified: boolean;
  summary: string;
}

export const INITIAL_DATA: GuardianResponse = {
  risk_scores: {
    accident_risk: "0%",
    crime_risk: "0%",
    crowd_anomaly: "0%",
    environmental_risk: "0%",
  },
  explanations: ["Awaiting input data..."],
  preventive_actions: ["Provide location details or upload an image."],
  safe_route_suggestion: "N/A",
  public_friendly_summary: "System ready. Please provide input to analyze urban risks.",
  timeline: [],
  daily_digest: "Welcome. Scan your environment to generate a safety digest.",
  weather_context: {
    temp: "--°C",
    condition: "Unknown",
    visibility: "Unknown"
  },
  smart_notifications: []
};