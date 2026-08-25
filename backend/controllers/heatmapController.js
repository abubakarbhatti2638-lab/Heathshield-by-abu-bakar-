const heatmapService = require('../services/heatmapService');
const { asyncHandler } = require('../middleware/errorHandler');

const getHeatmap = asyncHandler(async (req, res) => {
  const { lat, lon, radiusKm, gridSize } = req.query;

  const data = await heatmapService.getHeatmap(
    parseFloat(lat),
    parseFloat(lon),
    radiusKm ? parseFloat(radiusKm) : undefined,
    gridSize ? parseInt(gridSize, 10) : undefined
  );

  res.status(200).json({ success: true, data });
});

module.exports = { getHeatmap };
