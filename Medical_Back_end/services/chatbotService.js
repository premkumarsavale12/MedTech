import { ApiError } from '../utils/apiError.js';
import {
  findExactInventoryMatches,
  formatInventoryAnswer,
  parseProductAttributes
} from './inventoryMatcher.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest'];
const REQUEST_TIMEOUT_MS = 25000;
const MAX_HISTORY_TURNS = 10;

export const INTENTS = {
  MEDICINE_DESCRIPTION: 'medicine_description',
  MEDICINE_USES: 'medicine_uses',
  MEDICINE_SIDE_EFFECTS: 'medicine_side_effects',
  MEDICINE_PRECAUTIONS: 'medicine_precautions',
  MEDICINE_DOSAGE: 'medicine_dosage',
  MEDICINE_COMPARISON: 'medicine_comparison',
  INVENTORY_PRICE: 'inventory_price',
  INVENTORY_AVAILABILITY: 'inventory_availability',
  INVENTORY_EXPIRY: 'inventory_expiry',
  INVENTORY_BATCH: 'inventory_batch',
  INVENTORY_DETAILS: 'inventory_details',
  TRANSLATION: 'translation',
  GENERAL_HEALTH: 'general_health',
  PHARMACY_OPERATIONS: 'pharmacy_operations',
  CLARIFICATION_NEEDED: 'clarification_needed',
  GENERAL: 'general'
};

export const INVENTORY_INTENTS = new Set([
  INTENTS.INVENTORY_PRICE,
  INTENTS.INVENTORY_AVAILABILITY,
  INTENTS.INVENTORY_EXPIRY,
  INTENTS.INVENTORY_BATCH,
  INTENTS.INVENTORY_DETAILS
]);

export const SUPPORTED_LANGUAGES = [
  { code: 'auto', label: 'Auto (Match Input)', nativeLabel: 'Auto Detect', speechLang: 'en-IN' },
  { code: 'English', label: 'English', nativeLabel: 'English', speechLang: 'en-IN' },
  { code: 'Hindi', label: 'Hindi', nativeLabel: 'हिंदी', speechLang: 'hi-IN' },
  { code: 'Marathi', label: 'Marathi', nativeLabel: 'मराठी', speechLang: 'mr-IN' },
  { code: 'Gujarati', label: 'Gujarati', nativeLabel: 'ગુજરાતી', speechLang: 'gu-IN' },
  { code: 'Tamil', label: 'Tamil', nativeLabel: 'தமிழ்', speechLang: 'ta-IN' },
  { code: 'Telugu', label: 'Telugu', nativeLabel: 'తెలుగు', speechLang: 'te-IN' },
  { code: 'Kannada', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechLang: 'kn-IN' },
  { code: 'Bengali', label: 'Bengali', nativeLabel: 'বাংলা', speechLang: 'bn-IN' },
  { code: 'Malayalam', label: 'Malayalam', nativeLabel: 'മലയാളം', speechLang: 'ml-IN' },
  { code: 'Punjabi', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', speechLang: 'pa-IN' },
  { code: 'Urdu', label: 'Urdu', nativeLabel: 'اردو', speechLang: 'ur-IN' }
];

const LANGUAGE_ALIASES = {
  english: 'English',
  hindi: 'Hindi',
  marathi: 'Marathi',
  gujarati: 'Gujarati',
  gujarathi: 'Gujarati',
  tamil: 'Tamil',
  telugu: 'Telugu',
  kannada: 'Kannada',
  bengali: 'Bengali',
  malayalam: 'Malayalam',
  punjabi: 'Punjabi',
  urdu: 'Urdu'
};

export const normalizeHistory = (history = []) => {
  if (!Array.isArray(history)) return [];

  return history
    .filter((entry) => entry && typeof entry.content === 'string' && entry.content.trim())
    .slice(-MAX_HISTORY_TURNS)
    .map((entry) => ({
      role: entry.role === 'assistant' || entry.role === 'model' ? 'model' : 'user',
      parts: [{ text: entry.content.trim().slice(0, 2000) }]
    }));
};

const extractReplyText = (payload) => {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';

  return parts
    .filter((part) => typeof part?.text === 'string' && part.text.trim())
    .map((part) => part.text.trim())
    .join('\n')
    .trim();
};

const getModelQueue = () => {
  const primaryModel = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  return [...new Set([primaryModel, ...FALLBACK_MODELS])];
};

const callGeminiGenerateContent = async ({
  apiKey,
  model,
  systemInstruction,
  contents,
  temperature = 0.2,
  maxOutputTokens = 350,
  responseMimeType = null
}) => {
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig = {
    temperature,
    maxOutputTokens
  };
  if (responseMimeType) {
    generationConfig.responseMimeType = responseMimeType;
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents,
      generationConfig
    })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const upstreamMessage = data?.error?.message || `Gemini API error (${response.status})`;
    const err = new Error(upstreamMessage);
    err.statusCode = response.status;
    throw err;
  }

  const reply = extractReplyText(data);
  if (!reply) {
    const blockReason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
    throw new ApiError(
      502,
      blockReason ? `Response could not be generated (${blockReason})` : 'Empty response from AI assistant'
    );
  }

  return { reply, model };
};

const runGeminiWithFallback = async (params) => {
  const modelQueue = getModelQueue();
  let lastError = null;

  for (const model of modelQueue) {
    try {
      return await callGeminiGenerateContent({ ...params, model });
    } catch (error) {
      lastError = error;
      const retryable = [404, 429, 500, 502, 503].includes(error?.statusCode);
      if (!retryable) break;
    }
  }

  if (lastError instanceof ApiError) throw lastError;
  if (lastError?.name === 'TimeoutError' || lastError?.name === 'AbortError') {
    throw new ApiError(504, 'AI assistant timed out. Please try again.');
  }
  if (lastError?.statusCode === 429) {
    throw new ApiError(429, 'AI rate limit reached. Please wait a moment and try again.');
  }
  if (lastError?.statusCode === 401 || lastError?.statusCode === 403) {
    throw new ApiError(502, 'Gemini API authentication failed. Please check the API key.');
  }
  throw new ApiError(502, lastError?.message || 'Unable to get a response from AI assistant');
};

const detectLanguageFromScript = (text = '') => {
  if (/[\u0A80-\u0AFF]/.test(text)) return 'Gujarati';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'Tamil';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'Telugu';
  if (/[\u0C80-\u0CFF]/.test(text)) return 'Kannada';
  if (/[\u0980-\u09FF]/.test(text)) return 'Bengali';
  if (/[\u0D00-\u0D7F]/.test(text)) return 'Malayalam';
  if (/[\u0A00-\u0A7F]/.test(text)) return 'Punjabi';
  if (/[\u0600-\u06FF]/.test(text)) return 'Urdu';
  if (/[\u0900-\u097F]/.test(text)) {
    if (/(कशासाठी|आहे|कोणती|गोळी|काय|वापरतात|दुष्परिणाम|दुकानात|सांगा)/.test(text)) {
      return 'Marathi';
    }
    return 'Hindi';
  }
  return 'English';
};

const extractTargetLanguageFromMessage = (text = '') => {
  const lower = text.toLowerCase();
  for (const [alias, canonical] of Object.entries(LANGUAGE_ALIASES)) {
    const pattern = new RegExp(`(?:in|to|into|explain in|translate to|translate in)\\s+${alias}\\b`, 'i');
    if (pattern.test(lower)) {
      return canonical;
    }
  }
  if (/मराठीत|मराठी मध्ये/.test(text)) return 'Marathi';
  if (/हिंदी में/.test(text)) return 'Hindi';
  if (/ગુજરાતીમાં/.test(text)) return 'Gujarati';
  if (/தமிழில்/.test(text)) return 'Tamil';
  return '';
};

const extractMedicineFromHistory = (history = []) => {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    if (!entry?.content) continue;
    const attrs = parseProductAttributes(entry.content);
    if (attrs.coreTokens.length > 0 && entry.role === 'user') {
      const cleaned = entry.content
        .replace(/^(what is|what are|is|tell me|give me|check|explain|describe)\s+/i, '')
        .replace(/\b(used for|side effects|precautions|price|mrp|selling price|available|in my shop|expiry date|expire|batch number|dosage)\b/gi, '')
        .replace(/[?.!]/g, '')
        .trim();
      if (cleaned.length >= 2) return cleaned;
    }
  }
  return '';
};

export const fallbackClassifyIntent = (message = '', history = [], uiLanguage = 'auto') => {
  const text = String(message || '').trim();
  const lower = text.toLowerCase();
  const detectedUserLanguage = detectLanguageFromScript(text);
  const explicitTargetLang = extractTargetLanguageFromMessage(text);
  const requestedOutputLanguage =
    uiLanguage && uiLanguage !== 'auto'
      ? uiLanguage
      : explicitTargetLang || detectedUserLanguage;

  // 1. Translation request (e.g. "Explain in Gujarati", "Translate to Hindi")
  if (
    explicitTargetLang &&
    /^(explain|translate|reply|answer|say|tell|convert)\b/i.test(lower) &&
    text.split(/\s+/).length <= 6
  ) {
    return {
      intent: INTENTS.TRANSLATION,
      medicineQuery: '',
      brandName: '',
      strength: '',
      dosageForm: '',
      needsInventory: false,
      priceType: 'selling',
      detectedUserLanguage,
      requestedOutputLanguage: explicitTargetLang,
      clarificationQuestion: ''
    };
  }

  let intent = INTENTS.GENERAL;
  let priceType = 'selling';
  let needsInventory = false;

  if (/\b(expiry|expire|expires|expiration)\b/i.test(lower)) {
    intent = INTENTS.INVENTORY_EXPIRY;
    needsInventory = true;
  } else if (/\b(batch\s*(number|no)?)\b/i.test(lower)) {
    intent = INTENTS.INVENTORY_BATCH;
    needsInventory = true;
  } else if (/\b(mrp|selling price|price|rate|cost)\b/i.test(lower)) {
    intent = INTENTS.INVENTORY_PRICE;
    needsInventory = true;
    if (/\bmrp\b/i.test(lower) && !/\bselling\b/i.test(lower)) {
      priceType = 'mrp';
    } else if (/\bmrp\b/i.test(lower) && /\bselling\b/i.test(lower)) {
      priceType = 'both';
    }
  } else if (/\b(available|availability|in stock|in my shop|stock|quantity)\b/i.test(lower)) {
    intent = INTENTS.INVENTORY_AVAILABILITY;
    needsInventory = true;
  } else if (/\b(side effect|side effects|adverse)\b/i.test(lower)) {
    intent = INTENTS.MEDICINE_SIDE_EFFECTS;
  } else if (/\b(precaution|precautions|warning|warnings|avoid|contraindication|safe)\b/i.test(lower)) {
    intent = INTENTS.MEDICINE_PRECAUTIONS;
  } else if (/\b(dosage|dose|how much|how many|how to take)\b/i.test(lower)) {
    intent = INTENTS.MEDICINE_DOSAGE;
  } else if (/\b(difference between|compare|vs|versus)\b/i.test(lower)) {
    intent = INTENTS.MEDICINE_COMPARISON;
  } else if (/\b(used for|uses|use of|why is|why use|purpose|indication)\b/i.test(lower)) {
    intent = INTENTS.MEDICINE_USES;
  } else if (/^(what is|describe|tell me about)\b/i.test(lower)) {
    intent = INTENTS.MEDICINE_DESCRIPTION;
  }

  const hasPronounReference = /\b(it|its|this|that|same)\b/i.test(lower);
  let medicineQuery = text
    .replace(/^(what is|what are|is|are|tell me|give me|check|explain|describe)\s+/i, '')
    .replace(/\b(the|my|in my shop|in shop|in store|used for|side effects of|side effects|precautions of|precautions|selling price of|selling price|mrp of|mrp|price of|price|expiry date of|expiry date|batch number of|batch number|available|availability|stock of|stock|of|for)\b/gi, ' ')
    .replace(/\b(it|its|this|that)\b/gi, ' ')
    .replace(/[?.!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if ((!medicineQuery || medicineQuery.length < 2 || hasPronounReference) && history.length > 0) {
    const fromHistory = extractMedicineFromHistory(history);
    if (fromHistory) {
      medicineQuery = fromHistory;
    }
  }

  const parsed = parseProductAttributes(medicineQuery);
  const strength = parsed.strengths[0] || parsed.strengthNumbers[0] || '';
  const dosageForm = parsed.dosageForm || '';

  if (
    !medicineQuery &&
    (INVENTORY_INTENTS.has(intent) ||
      [
        INTENTS.MEDICINE_USES,
        INTENTS.MEDICINE_SIDE_EFFECTS,
        INTENTS.MEDICINE_PRECAUTIONS,
        INTENTS.MEDICINE_DOSAGE,
        INTENTS.MEDICINE_DESCRIPTION
      ].includes(intent))
  ) {
    intent = INTENTS.CLARIFICATION_NEEDED;
  }

  return {
    intent,
    medicineQuery,
    brandName: '',
    strength,
    dosageForm,
    needsInventory,
    priceType,
    detectedUserLanguage,
    requestedOutputLanguage,
    clarificationQuestion:
      intent === INTENTS.CLARIFICATION_NEEDED
        ? 'Which medicine or product are you asking about?'
        : ''
  };
};

const CLASSIFIER_SYSTEM_PROMPT = `You are a strict intent & entity classifier for a Medical Store AI assistant.
Analyze the conversation history and the user's latest message, and return ONLY valid JSON with these exact keys:
{
  "intent": one of [
    "medicine_description",
    "medicine_uses",
    "medicine_side_effects",
    "medicine_precautions",
    "medicine_dosage",
    "medicine_comparison",
    "inventory_price",
    "inventory_availability",
    "inventory_expiry",
    "inventory_batch",
    "inventory_details",
    "translation",
    "general_health",
    "pharmacy_operations",
    "clarification_needed",
    "general"
  ],
  "medicineQuery": "exact medicine/product name + strength + form resolved from the current message OR recent conversation history (empty string if none)",
  "brandName": "brand name if specifically mentioned, else empty string",
  "strength": "strength like 500mg or 650 if mentioned or resolved from history, else empty string",
  "dosageForm": "tablet|capsule|syrup|injection|cream|ointment|gel|drops|inhaler|suspension|empty string",
  "needsInventory": true only when user asks about shop stock, availability, selling price, MRP, expiry date, batch number, or shop product details,
  "priceType": "selling" | "mrp" | "both",
  "detectedUserLanguage": "English|Hindi|Marathi|Gujarati|Tamil|Telugu|Kannada|Bengali|Malayalam|Punjabi|Urdu|other",
  "requestedOutputLanguage": "language user explicitly asked for (e.g. Gujarati in 'Explain in Gujarati'), or detectedUserLanguage",
  "clarificationQuestion": "short question in requestedOutputLanguage if the user refers to 'it'/'its'/'this medicine' with NO medicine in current message or history, else empty string"
}

Classification rules:
1. "What is Paracetamol 500mg used for?" / "किस काम आती है?" / "कशासाठी वापरतात?" -> "medicine_uses"
2. "What are the side effects of X?" / "दुष्परिणाम?" -> "medicine_side_effects"
3. "What precautions for X?" -> "medicine_precautions"
4. "What is Amoxicillin?" / "What is Paracetamol 500mg?" -> "medicine_description"
5. "What is the price / rate / MRP of X?" -> "inventory_price", needsInventory: true
6. "Is X available in my shop?" / "kitna stock hai?" -> "inventory_availability", needsInventory: true
7. "What is the expiry date of X?" -> "inventory_expiry", needsInventory: true
8. "What is the batch number of X?" -> "inventory_batch", needsInventory: true
9. "Explain in Gujarati" / "Translate to Hindi" / "मराठीत सांगा" -> "translation"
10. Resolve pronouns ("it", "its", "this", "that", "iska", "tyache") from the latest medicine mentioned in history.
11. If the user asks about "its price", "is it available", "its side effects" and NO medicine appears in history or current message -> "clarification_needed".
12. If the user asks a compound question combining multiple unrelated parts (e.g. "uses and price"), use "general" and set needsInventory=true only if price/stock/expiry was asked.`;

export const classifyUserIntent = async ({
  apiKey,
  message,
  history = [],
  uiLanguage = 'auto'
}) => {
  const recent = normalizeHistory(history).slice(-6);
  const contents = [
    ...recent,
    { role: 'user', parts: [{ text: message }] }
  ];

  try {
    const { reply } = await runGeminiWithFallback({
      apiKey,
      systemInstruction: CLASSIFIER_SYSTEM_PROMPT,
      contents,
      temperature: 0,
      maxOutputTokens: 220,
      responseMimeType: 'application/json'
    });

    const parsed = JSON.parse(reply);
    const validIntents = new Set(Object.values(INTENTS));
    const intent = validIntents.has(parsed?.intent) ? parsed.intent : INTENTS.GENERAL;

    const detectedUserLanguage =
      typeof parsed?.detectedUserLanguage === 'string' && parsed.detectedUserLanguage.trim()
        ? parsed.detectedUserLanguage.trim()
        : detectLanguageFromScript(message);

    const requestedOutputLanguage =
      uiLanguage && uiLanguage !== 'auto'
        ? uiLanguage
        : (typeof parsed?.requestedOutputLanguage === 'string' && parsed.requestedOutputLanguage.trim()
            ? parsed.requestedOutputLanguage.trim()
            : detectedUserLanguage);

    return {
      intent,
      medicineQuery: typeof parsed?.medicineQuery === 'string' ? parsed.medicineQuery.trim() : '',
      brandName: typeof parsed?.brandName === 'string' ? parsed.brandName.trim() : '',
      strength: typeof parsed?.strength === 'string' ? parsed.strength.trim() : '',
      dosageForm: typeof parsed?.dosageForm === 'string' ? parsed.dosageForm.trim() : '',
      needsInventory: Boolean(parsed?.needsInventory) || INVENTORY_INTENTS.has(intent),
      priceType: ['selling', 'mrp', 'both'].includes(parsed?.priceType) ? parsed.priceType : 'selling',
      detectedUserLanguage,
      requestedOutputLanguage,
      clarificationQuestion:
        typeof parsed?.clarificationQuestion === 'string' ? parsed.clarificationQuestion.trim() : ''
    };
  } catch {
    return fallbackClassifyIntent(message, history, uiLanguage);
  }
};

export const buildIntentSystemInstruction = ({
  intent,
  outputLanguage = 'English',
  medicineQuery = '',
  matchedProducts = []
}) => {
  const languageDirective = `Respond strictly in ${outputLanguage} using natural, clear phrasing and its standard script.`;

  const strictCoreRules = [
    'CORE PRINCIPLE: One question = One relevant answer.',
    'Answer ONLY what the user specifically asked. NEVER add unrequested sections, extra headings, repeated facts, unrelated medicines, or boilerplate closing advice.',
    'Keep the answer short, natural, and accurate (typically 1-3 concise sentences unless more detail is explicitly requested).',
    'Never guess or invent medical facts. If uncertain, state clearly that you are uncertain.',
    'Do not include inventory, price, stock, or expiry information unless explicitly provided below for an inventory-related question.',
    'Medical safety: never provide unsafe dosage instructions, never prescribe antibiotics independently, include critical safety warnings only when clinically essential (such as overdose liver toxicity for Paracetamol side effects), and prioritize urgent medical care for emergency symptoms.'
  ];

  const intentDirectives = {
    [INTENTS.MEDICINE_DESCRIPTION]: `INTENT: Medicine Description ONLY${medicineQuery ? ` for ${medicineQuery}` : ''}. Provide ONLY a brief 1-2 sentence description stating what type/class of medicine it is and its primary role. Do NOT list detailed uses, side effects, precautions, dosage, or shop inventory.`,
    [INTENTS.MEDICINE_USES]: `INTENT: Medicine Uses ONLY${medicineQuery ? ` for ${medicineQuery}` : ''}. Provide ONLY what this medicine is used for in 1-3 concise sentences. Do NOT mention side effects, precautions, dosage, general description beyond naming it, price, stock, or expiry.`,
    [INTENTS.MEDICINE_SIDE_EFFECTS]: `INTENT: Side Effects ONLY${medicineQuery ? ` for ${medicineQuery}` : ''}. Provide ONLY the side effects (and essential overdose safety risk if clinically critical, e.g. liver damage on overdose). Do NOT explain its uses, description, precautions, price, or stock.`,
    [INTENTS.MEDICINE_PRECAUTIONS]: `INTENT: Precautions ONLY${medicineQuery ? ` for ${medicineQuery}` : ''}. Provide ONLY the key precautions, warnings, or contraindications. Do NOT explain its uses, side effects, price, or stock.`,
    [INTENTS.MEDICINE_DOSAGE]: `INTENT: Dosage Guidance ONLY${medicineQuery ? ` for ${medicineQuery}` : ''}. Give safe, responsible dosage guidance only; if prescription-dependent (e.g. antibiotics), pediatric, or variable by condition, advise confirming the exact dose with a doctor or licensed pharmacist. Do NOT add uses, side effects, or inventory.`,
    [INTENTS.MEDICINE_COMPARISON]: 'INTENT: Medicine Comparison ONLY. Answer ONLY the requested comparison concisely without adding inventory or unrelated treatments.',
    [INTENTS.GENERAL_HEALTH]: 'INTENT: General Health Question ONLY. Answer ONLY the health question concisely. If symptoms suggest an emergency, prioritize urgent medical attention.',
    [INTENTS.PHARMACY_OPERATIONS]: 'INTENT: Pharmacy Operations Question ONLY. Answer ONLY the pharmacy-related question concisely.',
    [INTENTS.GENERAL]: 'INTENT: Specific Question. Answer ONLY the exact question(s) asked in the user message without adding any unrequested information.'
  };

  const intentRule = intentDirectives[intent] || intentDirectives[INTENTS.GENERAL];

  const inventoryBlock =
    matchedProducts.length > 0
      ? `\n\nExact Shop Inventory Records (use ONLY if the user explicitly asked for price/stock/expiry/availability; never invent or alter any number or date):\n${JSON.stringify(matchedProducts)}`
      : '';

  return [
    'You are Medicare AI, a strict question-based medical and pharmacy assistant.',
    languageDirective,
    intentRule,
    ...strictCoreRules
  ].join('\n') + inventoryBlock;
};

const translateExactStatement = async ({ apiKey, text, targetLanguage }) => {
  const { reply, model } = await runGeminiWithFallback({
    apiKey,
    systemInstruction: [
      `Translate ONLY the provided text into ${targetLanguage}.`,
      'Keep all medicine names, numbers, currency amounts (₹), units, and dates completely unchanged.',
      'Output ONLY the translated text without adding extra sentences, headings, or notes.'
    ].join('\n'),
    contents: [{ role: 'user', parts: [{ text }] }],
    temperature: 0,
    maxOutputTokens: 250
  });
  return { reply, model };
};

const getLastAssistantMessage = (history = []) => {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i]?.role === 'assistant' || history[i]?.role === 'model') {
      const content = String(history[i].content || '').trim();
      if (content) return content;
    }
  }
  return '';
};

export const askChatbot = async ({ message, language = 'auto', history = [], businessId = null }) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new ApiError(500, 'Gemini API key is not configured on the server');
  }

  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    throw new ApiError(400, 'Please enter a question for the chatbot');
  }

  // 1. Classify intent & resolve follow-up medicine context
  const classification = await classifyUserIntent({
    apiKey,
    message: cleanMessage,
    history,
    uiLanguage: language
  });

  const outputLanguage =
    language && language !== 'auto'
      ? language
      : classification.requestedOutputLanguage || classification.detectedUserLanguage || 'English';

  // 2. Clarification needed (e.g. "What is its price?" with no medicine context)
  if (classification.intent === INTENTS.CLARIFICATION_NEEDED) {
    const baseClarification =
      classification.clarificationQuestion || 'Which medicine or product are you asking about?';
    if (outputLanguage !== 'English' && !classification.clarificationQuestion) {
      const translated = await translateExactStatement({
        apiKey,
        text: baseClarification,
        targetLanguage: outputLanguage
      }).catch(() => ({ reply: baseClarification, model: DEFAULT_MODEL }));
      return {
        reply: translated.reply,
        model: translated.model,
        language: outputLanguage,
        intent: INTENTS.CLARIFICATION_NEEDED,
        matchedProducts: []
      };
    }

    return {
      reply: baseClarification,
      model: DEFAULT_MODEL,
      language: outputLanguage,
      intent: INTENTS.CLARIFICATION_NEEDED,
      matchedProducts: []
    };
  }

  // 3. Translation request (e.g. "Explain in Gujarati")
  if (classification.intent === INTENTS.TRANSLATION) {
    const previousAnswer = getLastAssistantMessage(history);
    if (!previousAnswer) {
      const askWhat = 'Please ask a question first or share the text you want translated.';
      const replyText =
        outputLanguage !== 'English'
          ? (await translateExactStatement({ apiKey, text: askWhat, targetLanguage: outputLanguage }).catch(() => ({ reply: askWhat }))).reply
          : askWhat;
      return {
        reply: replyText,
        model: DEFAULT_MODEL,
        language: outputLanguage,
        intent: INTENTS.TRANSLATION,
        matchedProducts: []
      };
    }

    const translated = await translateExactStatement({
      apiKey,
      text: previousAnswer,
      targetLanguage: outputLanguage
    });

    return {
      reply: translated.reply,
      model: translated.model,
      language: outputLanguage,
      intent: INTENTS.TRANSLATION,
      matchedProducts: []
    };
  }

  // 4. Pure Inventory DB Intents (AI never fabricates stock, price, MRP, expiry, or batch)
  if (INVENTORY_INTENTS.has(classification.intent)) {
    const matches = await findExactInventoryMatches({
      businessId,
      medicineQuery: classification.medicineQuery || cleanMessage,
      brandName: classification.brandName,
      strength: classification.strength,
      dosageForm: classification.dosageForm
    });

    const deterministicReply = formatInventoryAnswer({
      intent: classification.intent,
      queryLabel: classification.medicineQuery || cleanMessage,
      matches,
      priceType: classification.priceType
    });

    if (outputLanguage !== 'English') {
      const translated = await translateExactStatement({
        apiKey,
        text: deterministicReply,
        targetLanguage: outputLanguage
      }).catch(() => ({ reply: deterministicReply, model: 'database' }));

      return {
        reply: translated.reply,
        model: translated.model,
        language: outputLanguage,
        intent: classification.intent,
        matchedProducts: []
      };
    }

    return {
      reply: deterministicReply,
      model: 'database',
      language: outputLanguage,
      intent: classification.intent,
      matchedProducts: []
    };
  }

  // 5. Medical, Health, Pharmacy, or General Question (no unrequested inventory injection)
  let matchedProducts = [];
  if (classification.intent === INTENTS.GENERAL && classification.needsInventory && classification.medicineQuery) {
    matchedProducts = await findExactInventoryMatches({
      businessId,
      medicineQuery: classification.medicineQuery,
      brandName: classification.brandName,
      strength: classification.strength,
      dosageForm: classification.dosageForm
    });
  }

  const systemInstruction = buildIntentSystemInstruction({
    intent: classification.intent,
    outputLanguage,
    medicineQuery: classification.medicineQuery,
    matchedProducts
  });

  const contents = [
    ...normalizeHistory(history),
    { role: 'user', parts: [{ text: cleanMessage }] }
  ];

  const { reply, model } = await runGeminiWithFallback({
    apiKey,
    systemInstruction,
    contents,
    temperature: 0.25,
    maxOutputTokens: 350
  });

  return {
    reply,
    model,
    language: outputLanguage,
    intent: classification.intent,
    matchedProducts: []
  };
};
