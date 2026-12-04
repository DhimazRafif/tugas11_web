import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from '@prisma/client';

export class CreateStudentDto {
  @IsString({ message: 'Nama harus berupa teks' })
  @MinLength(3, { message: 'Nama mahasiswa minimal 3 huruf' })
  name: string;

  @IsEmail({}, { message: 'Format email tidak valid' })
  email: string;

  @IsString({ message: 'Password harus berupa teks' })
  @MinLength(6, { message: 'Password minimal 6 karakter' })
  password: string;

  @IsString({ message: 'Jurusan harus berupa teks' })
  @IsNotEmpty({ message: 'Major tidak boleh kosong' })
  major: string;

  @IsOptional()
  @IsEnum(Role, { message: 'Role tidak valid (STUDENT atau ADMIN)' })
  role?: Role;
}
