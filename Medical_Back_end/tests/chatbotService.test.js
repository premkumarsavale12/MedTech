import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchExactProductsFromList,
  formatInventoryAnswer,
  formatExpiryDate
} from '../services/inventoryMatcher.js';
import {
  INTENTS,
  fallbackClassifyIntent,
  buildIntentSystemInstruction,
  normalizeHistory,
  askChatbot
} from '../services/chatbotService.js';

const sampleProducts = [
  {
    _id: '1',
    name: 'Paracetamol 500mg',
    sku: 'PARA-500',
    brandId: { name: 'Generic' },
    unitId: { shortName: 'units', name: 'Units' },
    sellingPrice: 22,
    mrp: 25,
    currentStock: 11,
    expiryDate: '2028-02-17T00:00:00.000Z',
    batchNumber: ['B101']
  },
  {
    _id: '2',
    name: 'Paracetamol 650mg Tablet',
    sku: 'PARA-650',
    brandId: { name: 'Generic' },
    unitId: { shortName: 'strips', name: 'Strips' },
    sellingPrice: 30,
    mrp: 35,
    currentStock: 18,
    expiryDate: '2027-09-10T00:00:00.000Z',
    batchNumber: ['B202']
  },
  {
    _id: '3',
    name: 'Dolo 650',
    sku: 'DOLO-650',
    brandId: { name: 'Micro Labs' },
    unitId: { shortName: 'strips', name: 'Strips' },
    sellingPrice: 32,
    mrp: 34,
    currentStock: 40,
    expiryDate: '2028-05-01T00:00:00.000Z',
    batchNumber: ['DL09']
  },
  {
    _id: '4',
    name: 'Paracetamol 500mg Syrup',
    sku: 'PARA-SYP-500',
    brandId: { name: 'Generic' },
    unitId: { shortName: 'bottles', name: 'Bottles' },
    sellingPrice: 48,
    mrp: 52,
    currentStock: 5,
    expiryDate: '2027-11-20T00:00:00.000Z',
    batchNumber: ['SY55']
  }
];

test('exact inventory matcher matches exact strength and rejects wrong strengths or missing brands', () => {
  const exact500 = matchExactProductsFromList(sampleProducts, {
    medicineQuery: 'Paracetamol 500mg',
    strength: '500mg'
  });
  assert.equal(exact500.length, 1);
  assert.equal(exact500[0].name, 'Paracetamol 500mg');

  const syrup500 = matchExactProductsFromList(sampleProducts, {
    medicineQuery: 'Paracetamol 500mg Syrup',
    strength: '500mg',
    dosageForm: 'syrup'
  });
  assert.equal(syrup500.length, 1);
  assert.equal(syrup500[0].name, 'Paracetamol 500mg Syrup');

  // Must not treat generic Paracetamol 650mg as Crocin 650 brand match
  const missingBrand = matchExactProductsFromList(sampleProducts, {
    medicineQuery: 'Crocin 650',
    brandName: 'Crocin',
    strength: '650'
  });
  assert.equal(missingBrand.length, 0);

  // Must not match 500mg when 250mg is requested
  const wrongStrength = matchExactProductsFromList(sampleProducts, {
    medicineQuery: 'Paracetamol 250mg',
    strength: '250mg'
  });
  assert.equal(wrongStrength.length, 0);
});

test('formatInventoryAnswer produces exact database-only answers without unrequested fields', () => {
  const matched = [
    {
      id: '1',
      name: 'Paracetamol 500mg',
      unit: 'units',
      sellingPrice: 22,
      mrp: 25,
      currentStock: 11,
      expiryDate: '2028-02-17'
    }
  ];

  assert.equal(
    formatInventoryAnswer({ intent: INTENTS.INVENTORY_PRICE, matches: matched, priceType: 'selling' }),
    'The selling price of Paracetamol 500mg is ₹22.'
  );
  assert.equal(
    formatInventoryAnswer({ intent: INTENTS.INVENTORY_AVAILABILITY, matches: matched }),
    'Yes, Paracetamol 500mg is available. Current stock: 11 units.'
  );
  assert.equal(formatExpiryDate('2028-02-17'), '17 February 2028');
  assert.equal(
    formatInventoryAnswer({ intent: INTENTS.INVENTORY_EXPIRY, matches: matched }),
    'The expiry date of Paracetamol 500mg is 17 February 2028.'
  );
  assert.match(
    formatInventoryAnswer({ intent: INTENTS.INVENTORY_AVAILABILITY, queryLabel: 'Augmentin 625', matches: [] }),
    /No exact match/
  );
});

test('fallbackClassifyIntent resolves intents, follow-up pronouns, translations, and unclear references', () => {
  assert.equal(
    fallbackClassifyIntent('What is Paracetamol 500mg used for?').intent,
    INTENTS.MEDICINE_USES
  );
  assert.equal(
    fallbackClassifyIntent('What are the side effects of Paracetamol?').intent,
    INTENTS.MEDICINE_SIDE_EFFECTS
  );
  assert.equal(
    fallbackClassifyIntent('What is Amoxicillin?').intent,
    INTENTS.MEDICINE_DESCRIPTION
  );
  assert.equal(
    fallbackClassifyIntent('What is the price of Paracetamol 500mg?').intent,
    INTENTS.INVENTORY_PRICE
  );
  assert.equal(
    fallbackClassifyIntent('Is Paracetamol 500mg available in my shop?').intent,
    INTENTS.INVENTORY_AVAILABILITY
  );
  assert.equal(
    fallbackClassifyIntent('What is the expiry date of Paracetamol 500mg?').intent,
    INTENTS.INVENTORY_EXPIRY
  );

  // Follow-up resolution using conversation history
  const history = [
    { role: 'user', content: 'What is Paracetamol 500mg?' },
    { role: 'assistant', content: 'Paracetamol 500mg is a pain reliever and fever reducer.' }
  ];
  const followUpSideEffects = fallbackClassifyIntent('What are its side effects?', history);
  assert.equal(followUpSideEffects.intent, INTENTS.MEDICINE_SIDE_EFFECTS);
  assert.match(followUpSideEffects.medicineQuery, /Paracetamol 500mg/i);

  const followUpPrice = fallbackClassifyIntent('What is its price?', history);
  assert.equal(followUpPrice.intent, INTENTS.INVENTORY_PRICE);
  assert.match(followUpPrice.medicineQuery, /Paracetamol 500mg/i);

  const translationReq = fallbackClassifyIntent('Explain in Gujarati.', history);
  assert.equal(translationReq.intent, INTENTS.TRANSLATION);
  assert.equal(translationReq.requestedOutputLanguage, 'Gujarati');

  // Unclear pronoun without prior history triggers clarification
  const unclear = fallbackClassifyIntent('What is its price?', []);
  assert.equal(unclear.intent, INTENTS.CLARIFICATION_NEEDED);
});

test('buildIntentSystemInstruction enforces strict one-question-one-answer isolation', () => {
  const usesPrompt = buildIntentSystemInstruction({
    intent: INTENTS.MEDICINE_USES,
    outputLanguage: 'English',
    medicineQuery: 'Paracetamol 500mg'
  });
  assert.match(usesPrompt, /One question = One relevant answer/i);
  assert.match(usesPrompt, /Medicine Uses ONLY/i);
  assert.doesNotMatch(usesPrompt, /Exact Shop Inventory Records/);
});

test('normalizeHistory maps assistant roles to Gemini model roles and caps length', () => {
  const history = Array.from({ length: 14 }, (_, idx) => ({
    role: idx % 2 === 0 ? 'user' : 'assistant',
    content: `msg-${idx}`
  }));

  const normalized = normalizeHistory(history);
  assert.equal(normalized.length, 10);
  assert.equal(normalized[0].role, 'user');
  assert.equal(normalized[1].role, 'model');
  assert.equal(normalized[0].parts[0].text, 'msg-4');
});

test('askChatbot handles classification, clarification, translation, and Gemini calls', async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;
  const originalFetch = globalThis.fetch;

  try {
    process.env.GEMINI_API_KEY = '';
    await assert.rejects(
      () => askChatbot({ message: 'What is Dolo 650 used for?' }),
      /not configured/i
    );

    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';

    // 1. Mock classifier + answer call
    let callCount = 0;
    globalThis.fetch = async () => {
      callCount += 1;
      if (callCount === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        intent: 'medicine_uses',
                        medicineQuery: 'Paracetamol 500mg',
                        brandName: '',
                        strength: '500mg',
                        dosageForm: '',
                        needsInventory: false,
                        priceType: 'selling',
                        detectedUserLanguage: 'English',
                        requestedOutputLanguage: 'English',
                        clarificationQuestion: ''
                      })
                    }
                  ]
                }
              }
            ]
          })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: 'Paracetamol 500mg is used to relieve mild to moderate pain and reduce fever.'
                  }
                ]
              }
            }
          ]
        })
      };
    };

    const usesResult = await askChatbot({
      message: 'What is Paracetamol 500mg used for?'
    });
    assert.equal(usesResult.intent, INTENTS.MEDICINE_USES);
    assert.equal(
      usesResult.reply,
      'Paracetamol 500mg is used to relieve mild to moderate pain and reduce fever.'
    );
    assert.deepEqual(usesResult.matchedProducts, []);

    // 2. Mock clarification_needed when no medicine context exists
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intent: 'clarification_needed',
                    medicineQuery: '',
                    needsInventory: false,
                    detectedUserLanguage: 'English',
                    requestedOutputLanguage: 'English',
                    clarificationQuestion: 'Which medicine are you asking about?'
                  })
                }
              ]
            }
          }
        ]
      })
    });

    const clarifyResult = await askChatbot({
      message: 'What is its price?',
      history: []
    });
    assert.equal(clarifyResult.intent, INTENTS.CLARIFICATION_NEEDED);
    assert.equal(clarifyResult.reply, 'Which medicine are you asking about?');
  } finally {
    process.env.GEMINI_API_KEY = originalKey;
    process.env.GEMINI_MODEL = originalModel;
    globalThis.fetch = originalFetch;
  }
});
