import { Router } from 'express';
import * as controller from '../controllers/userController.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { createUserBody, updateUserBody } from '../validators/userSchemas.js';

/** Only for administrators, see app.js. */
export const userRoutes = Router();

const params = idParams;

userRoutes.get('/', controller.listUsers);
userRoutes.post('/', validate({ body: createUserBody }), controller.createUser);
userRoutes.get('/:id', validate({ params }), controller.getUser);
userRoutes.patch(
  '/:id',
  validate({ params, body: updateUserBody }),
  controller.updateUser,
);
