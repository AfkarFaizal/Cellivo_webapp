import { Router } from 'express';
import { protect } from '../../core/auth.js';
import { requireAnyPermission, requirePermission } from '../../core/permissions.js';
import { wrap } from '../../core/errors.js';
import * as controller from './brand.controller.js';

const router = Router();
router.use(protect);
router.get('/brand', requireAnyPermission('settings.view', 'templates.view'), wrap(controller.getBrand));
router.put('/brand', requirePermission('settings.edit'), wrap(controller.updateBrand));
router.put('/brand/templates', requirePermission('templates.edit'), wrap(controller.updateTemplates));
export default router;
