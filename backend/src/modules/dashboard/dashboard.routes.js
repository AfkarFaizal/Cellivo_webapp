import { Router } from 'express';
import { protect } from '../../core/auth.js';
import { requirePermission } from '../../core/permissions.js';
import { wrap } from '../../core/errors.js';
import { getSummary } from './dashboard.controller.js';

const router = Router();
router.use(protect, requirePermission('dashboard.view'));
router.get('/summary', wrap(getSummary));
export default router;
