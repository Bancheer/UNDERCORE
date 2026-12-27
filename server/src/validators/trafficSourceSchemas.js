import { z } from 'zod';
import { text } from './common.js';

export const trafficSourceBody = z.strictObject({ name: text(2, 50) });
