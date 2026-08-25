const aiService = require('../services/aiService');
const { asyncHandler } = require('../middleware/errorHandler');

const askAssistant = asyncHandler(async (req, res) => {
  const { query, context, sessionId } = req.body;

  const { answer, usedFallback } = await aiService.generateResponse(query, context, sessionId);

  res.status(200).json({
    success: true,
    data: {
      answer,
      usedFallback // lets the frontend show a subtle "AI fallback mode" indicator if desired
    }
  });
});

module.exports = { askAssistant };
