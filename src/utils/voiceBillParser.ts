/**
 * Voice Bill Natural Language Parser
 * Extracts item name and price from voice-to-text input (English & Urdu).
 * Examples:
 *   "Chai 150" -> { name: "Chai", price: 150 }
 *   "Sugar 240 rupees" -> { name: "Sugar", price: 240 }
 *   "Milk 1L 220" -> { name: "Milk 1L", price: 220 }
 *   "چائے 150" -> { name: "چائے", price: 150 }
 *   "چینی 240 روپے" -> { name: "چینی", price: 240 }
 *   "Chai dedh sau" -> { name: "Chai", price: 150 }
 *   "150" -> { name: "Item", price: 150 }
 */

import { toTitleCase } from './datamuseSuggest';

const URDU_NUM_WORDS: Record<string, number> = {
  'dedh sau': 150,
  'dedh so': 150,
  'dhai sau': 250,
  'dhai so': 250,
  'sau': 100,
  'so': 100,
  'hazaar': 1000,
  'hazar': 1000,
  'پچاس': 50,
  'سو': 100,
  'ڈیڑھ سو': 150,
  'دو سو': 200,
  'ڈھائی سو': 250,
  'تین سو': 300,
  'چار سو': 400,
  'پانچ سو': 500,
  'ہزار': 1000,
};

export interface ParsedVoiceItem {
  name: string;
  price: number;
  raw: string;
}

export function parseVoiceBillText(raw: string): ParsedVoiceItem | null {
  if (!raw || !raw.trim()) return null;
  let text = raw.trim();

  // Normalize common spoken currency suffixes
  text = text.replace(/(?:rupees?|rupaye?|rs\.?|روپے|کا|کی)\s*$/i, '').trim();

  // 1. Check for spoken Urdu words (e.g. "Chai dedh sau", "Sugar dhai so")
  for (const [phrase, numValue] of Object.entries(URDU_NUM_WORDS)) {
    const regex = new RegExp(`^(.*?)\\s*${phrase}$`, 'i');
    const match = text.match(regex);
    if (match) {
      const namePart = match[1].trim();
      const cleanName = namePart ? toTitleCase(namePart) : 'Item';
      return {
        name: cleanName,
        price: numValue,
        raw,
      };
    }
  }

  // 2. Trailing digit match: "Chai 150", "Sugar 2.5kg 350", "Panadol 500mg 40"
  // Look for the last standalone integer/float that acts as price
  const trailingDigitMatch = text.match(/^(.*?)(?:\s+)(\d+(?:\.\d+)?)$/);
  if (trailingDigitMatch) {
    const rawName = trailingDigitMatch[1].trim();
    const price = Math.round(parseFloat(trailingDigitMatch[2]) || 0);
    if (price > 0) {
      const cleanName = rawName ? toTitleCase(rawName) : 'Item';
      return {
        name: cleanName,
        price,
        raw,
      };
    }
  }

  // 3. Just a pure number spoken: "150", "200"
  const loneNum = parseFloat(text);
  if (!isNaN(loneNum) && loneNum > 0 && /^\d+(?:\.\d+)?$/.test(text)) {
    return {
      name: 'Item',
      price: Math.round(loneNum),
      raw,
    };
  }

  // 4. Leading number match: "150 Chai", "250 Sugar"
  const leadingDigitMatch = text.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
  if (leadingDigitMatch) {
    const price = Math.round(parseFloat(leadingDigitMatch[1]) || 0);
    const rawName = leadingDigitMatch[2].trim();
    if (price > 0 && rawName) {
      const cleanName = toTitleCase(rawName);
      return {
        name: cleanName,
        price,
        raw,
      };
    }
  }

  return null;
}

