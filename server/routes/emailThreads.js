const router = require('express').Router();
const verifyToken = require('../middleware/auth');
const ctrl = require('../controllers/emailThreadController');

router.get('/',                        verifyToken, ctrl.getAll);
router.get('/order/:orderId',          verifyToken, ctrl.getThreadsByOrder);
router.get('/by-email/:clientEmail',   verifyToken, ctrl.getThreadsByEmail);
router.post('/send',                   verifyToken, ctrl.sendToClient);
router.post('/log-reply',              verifyToken, ctrl.logInboundReply);

module.exports = router;
