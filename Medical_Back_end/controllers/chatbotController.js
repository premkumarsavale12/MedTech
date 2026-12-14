import { ApiError } from '../utils/apiError.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { askChatbot, SUPPORTED_LANGUAGES } from '../services/chatbotService.js';

export const getChatbotStatus = (req, res) => {
  const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  res.status(200).json(
    new ApiResponse(
      200,
      {
        configured,
        model: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
        languages: SUPPORTED_LANGUAGES
      },
      'Chatbot status retrieved'
    )
  );
};

export const askChatbotQuestion = async (req, res, next) => {
  try {
    const { message, language = 'auto', history = [] } = req.body || {};

    if (typeof message !== 'string' || !message.trim()) {
      throw new ApiError(400, 'Question message is required');
    }

    if (message.trim().length > 2000) {
      throw new ApiError(400, 'Question is too long (maximum 2000 characters)');
    }

    const result = await askChatbot({
      message: message.trim(),
      language: typeof language === 'string' && language.trim() ? language.trim() : 'auto',
      history,
      businessId: req.user?.businessId
    });

    res.status(200).json(
      new ApiResponse(200, result, 'Chatbot response generated successfully')
    );
  } catch (error) {
    next(error);
  }
};
