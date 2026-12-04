import { Role } from '@prisma/client';

export class Student {
  id: string;
  name: string;
  email: string;
  major: string;
  role: Role;
}
