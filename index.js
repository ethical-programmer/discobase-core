const { DiscoBase } = require('./lib/DiscoBase');
const startDashboard = require('./admin/dashboard.js');

module.exports = { 
    DiscoBase,
    startDashboard // For manual dashboard start if needed
};
module.exports.default = DiscoBase;
