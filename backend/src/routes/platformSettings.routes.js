import { Router } from 'express';
import platformSettingsController from '../controllers/platformSettings.controller.js';

const router = Router();

router.get('/', platformSettingsController.getPublicPlatformSettings);

export default router;
