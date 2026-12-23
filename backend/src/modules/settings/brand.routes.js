import { Router } from 'express';
import { protect } from '../../core/auth.js';
import { requirePermission } from '../../core/permissions.js';
import { wrap } from '../../core/errors.js';
import * as controller from './brand.controller.js';

const router = Router();
router.use(protect);
router.get('/brand', requirePermission('settings.view'), wrap(controller.getBrand));
router.put('/brand', requirePermission('settings.edit'), wrap(controller.updateBrand));
export default router;
