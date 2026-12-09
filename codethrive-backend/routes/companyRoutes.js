const express = require('express');
const {
  getCompanyProfile,
  updateCompanyProfile,
  getClientNetworkInfo,
  testMDWhatsappAlert,
} = require('../controllers/companyController');

const router = express.Router();

router.get('/network-info', getClientNetworkInfo);
router.post('/test-md-whatsapp', testMDWhatsappAlert);

router.route('/')
  .get(getCompanyProfile)
  .put(updateCompanyProfile)
  .post(updateCompanyProfile);

module.exports = router;
