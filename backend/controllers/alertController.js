const alertService = require('../services/alertService');
const { asyncHandler } = require('../middleware/errorHandler');

const getAlerts = asyncHandler(async (req, res) => {
  const alerts = alertService.getAlerts();
  res.status(200).json({ success: true, data: alerts });
});

module.exports = { getAlerts };
