import { GoogleGenAI, Type, Schema } from "@google/genai";
import { GuardianResponse } from "../types";

// Define the exact schema required by the prompt
const responseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    risk_scores: {
      type: Type.OBJECT,
      properties: {
        accident_risk: { type: Type.STRING, description: "Percentage risk (e.g. '45%')" },
        crime_risk: { type: Type.STRING, description: "Percentage risk (e.g. '20%')" },
        crowd_anomaly: { type: Type.STRING, description: "Percentage risk (e.g. '10%')" },
        environmental_risk: { type: Type.STRING, description: "Percentage risk (e.g. '5%')" },
      },
      required: ["accident_risk", "crime_risk", "crowd_anomaly", "environmental_risk"],
    },
    explanations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Short explanations of detected risks",
    },
    preventive_actions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Quick preventive actions",
    },
    safe_route_suggestion: { type: Type.STRING, description: "Short route tip" },
    public_friendly_summary: { type: Type.STRING, description: "2-3 line explanation" },
    timeline: {
      type: Type.ARRAY,
      description: "Predicted risk for the next 60 minutes at 15 min intervals",
      items: {
        type: Type.OBJECT,
        properties: {
          time: { type: Type.STRING, description: "e.g. 'Now', '+15m', '+30m', '+45m'" },
          risk_score: { type: Type.INTEGER, description: "0-100 risk level" },
          factor: { type: Type.STRING, description: "Reason for risk change e.g. 'Sunset', 'Traffic'" }
        }
      }
    },
    daily_digest: { type: Type.STRING, description: "A brief daily safety forecast based on current conditions" },
    weather_context: {
      type: Type.OBJECT,
      properties: {
        temp: { type: Type.STRING, description: "Estimated temp e.g. '24°C'" },
        condition: { type: Type.STRING, description: "e.g. 'Cloudy', 'Rainy'" },
        visibility: { type: Type.STRING, description: "e.g. 'Good', 'Low'" }
      }
    },
    smart_notifications: {
      type: Type.ARRAY,
      description: "Urgent alerts about specific changing risk factors. Causality is key.",
      items: {
        type: Type.OBJECT,
        properties: {
          message: { type: Type.STRING, description: "Specific alert, e.g., 'Rain increasing accident risk by 22%' or 'Crowd growing fast at Market'" },
          type: { type: Type.STRING, enum: ['weather', 'crowd', 'accident', 'infrastructure'] },
          priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] }
        },
        required: ['message', 'type', 'priority']
      }
    }
  },
  required: [
    "risk_scores",
    "explanations",
    "preventive_actions",
    "safe_route_suggestion",
    "public_friendly_summary",
    "timeline",
    "daily_digest",
    "weather_context",
    "smart_notifications"
  ],
};

const SYSTEM_INSTRUCTION = `
You are VillageGuardian (Rural Edition), a safety assistant for villages and rural areas.
Your goal: respond fast, be warm and helpful, and focus on rural hazards.

Analyze inputs (text, images, weather).
Focus on:
1. **Infrastructure:** Unpaved/mud roads, lack of streetlights, open wells/drains.
2. **Traffic/Animals:** Cattle on road, tractors, speeding bikes on narrow paths.
3. **Weather:** Fog, heavy rain causing waterlogging, smoke from chulhas affecting visibility.
4. **Social:** Village bazaars, festivals, isolated paths at night.

Keep explanations simple and localized.
Create a 60-minute risk timeline.
Generate a 'Daily Digest' that sounds like a helpful village elder's advice.
Generate 'Smart Notifications' that are urgent and specific. Connect the cause to the effect (e.g., 'Fog reducing visibility -> High Accident Risk').
NEVER provide medical or legal advice.
`;

const fileToGenerativePart = async (file: File) => {
  return new Promise<{ inlineData: { data: string; mimeType: string } }>(
    (resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = reader.result as string;
        const base64Content = base64Data.split(",")[1];
        resolve({
          inlineData: {
            data: base64Content,
            mimeType: file.type,
          },
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }
  );
};

export const analyzeRisk = async (
  text: string,
  image: File | null,
  context: { time?: string; weather?: string } = {}
): Promise<GuardianResponse> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found");
  }

  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-2.5-flash";
  const parts: any[] = [];

  if (image) {
    const imagePart = await fileToGenerativePart(image);
    parts.push(imagePart);
  }

  let promptText = `Analyze the following rural village scene for risks.`;
  if (text) promptText += `\nUser Report: ${text}`;
  if (context.time) promptText += `\nTime: ${context.time}`;
  if (context.weather) promptText += `\nWeather: ${context.weather}`;

  parts.push({ text: promptText });

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: { parts },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.4, 
      },
    });

    if (response.text) {
      return JSON.parse(response.text) as GuardianResponse;
    }
    throw new Error("No response generated");
  } catch (error) {
    console.error("Analysis failed:", error);
    throw error;
  }
};

export const verifyCommunityReport = async (
  type: string,
  description: string
): Promise<{ valid: boolean; severity: 'low' | 'medium' | 'high'; summary: string }> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key not found");
  const ai = new GoogleGenAI({ apiKey });
  const modelId = "gemini-2.5-flash";

  const prompt = `
    You are a village safety moderator. Analyze this report:
    Type: ${type}
    Description: "${description}"

    Is this a valid safety hazard or community issue in a rural context?
    Assign a severity (low, medium, high).
    Summarize in 3-5 words.
    
    If it's gibberish or not safety-related, mark valid as false.
  `;

  const schema: Schema = {
      type: Type.OBJECT,
      properties: {
          valid: { type: Type.BOOLEAN },
          severity: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
          summary: { type: Type.STRING }
      },
      required: ['valid', 'severity', 'summary']
  }

  const response = await ai.models.generateContent({
      model: modelId,
      contents: { parts: [{ text: prompt }] },
      config: { 
        responseMimeType: "application/json", 
        responseSchema: schema,
        temperature: 0.3
      }
  });

  if (response.text) return JSON.parse(response.text);
  throw new Error("Verification failed");
};