const router = require('express').Router();
const ctrl = require('../controllers/leaveController');
const verifyToken = require('../middleware/auth');
const { requireRole } = require('../middleware/roleGuard');

router.use(verifyToken);

// All authenticated users
router.post('/request', ctrl.request);
router.get('/user/:userId', ctrl.userHistory);
router.get('/team/calendar', ctrl.teamCalendar);

// Admin-level routes
router.get('/team', requireRole('superadmin', 'hr_admin', 'hr_user', 'overall_admin', 'admin'), ctrl.getTeamAll);

// HR admin + superadmin routes
router.get('/pending', requireRole('superadmin', 'hr_admin'), ctrl.getPending);
router.get('/all', requireRole('superadmin', 'hr_admin'), ctrl.getAll);
router.patch('/:id/review', requireRole('superadmin', 'hr_admin'), ctrl.review);

module.exports = router;
