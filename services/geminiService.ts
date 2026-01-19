
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export async function analyzeColumns(columns: string[], context: 'date_file' | 'master_file'): Promise<{
  orderNoCol: string;
  serialNoCol?: string;
  qtyCol?: string;
}> {
  const model = 'gemini-3-flash-preview';
  const prompt = `
    Analyze these Excel column headers: [${columns.join(', ')}].
    This is for a ${context === 'date_file' ? 'daily transaction file' : 'master data file extracted from PDF'}.
    
    Identify which column most likely contains:
    1. The "Order Number" (often looks like "Order No", "Order ID", "Reference").
    2. The "Serial Number" (only for date_file, often looks like "S.No", "Serial", "No").
    3. The "Quantity" (only for date_file, often looks like "Qty", "Quantity", "Count", "Total Units").

    Return the result in valid JSON format.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            orderNoCol: { type: Type.STRING, description: "The exact column name for Order Number" },
            serialNoCol: { type: Type.STRING, description: "The exact column name for Serial Number (if applicable)" },
            qtyCol: { type: Type.STRING, description: "The exact column name for Quantity (if applicable)" }
          },
          required: ["orderNoCol"]
        }
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    // Fallback logic
    return { 
      orderNoCol: columns.find(c => c.toLowerCase().includes('order')) || columns[0],
      serialNoCol: columns.find(c => c.toLowerCase().includes('serial') || c.toLowerCase().includes('s.no')) || columns[0],
      qtyCol: columns.find(c => c.toLowerCase().includes('qty') || c.toLowerCase().includes('quantity'))
    };
  }
}
