import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';

const SAFE_STUDENT_SELECT = {
  id: true,
  name: true,
  email: true,
  major: true,
  role: true,
} satisfies Prisma.StudentSelect;

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}
  async create(createStudentDto: CreateStudentDto) {
    const { password, ...rest } = createStudentDto;
    const passwordHash = await bcrypt.hash(password, 10);

    try {
      return await this.prisma.student.create({
        data: {
          ...rest,
          passwordHash,
        },
        select: SAFE_STUDENT_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email sudah terdaftar');
      }
      throw error;
    }
  }

  async findAll(major?: string, search?: string) {
    return this.prisma.student.findMany({
      where: {
        ...(major && {
          major: { equals: major, mode: 'insensitive' },
        }),
        ...(search && {
          name: { contains: search, mode: 'insensitive' },
        }),
      },
      orderBy: { name: 'asc' },
    });
  }

  async getStats() {
    const totalStudents = await this.prisma.student.count();
    const byMajor = await this.prisma.student.groupBy({
      by: ['major'],
      _count: { id: true },
    });

    return {
      totalStudents,
      byMajor: byMajor.map((item) => ({
        major: item.major,
        count: item._count.id,
      })),
    };
  }

  async findOne(id: string) {
    const student = await this.prisma.student.findUnique({
      where: { id },
      select: SAFE_STUDENT_SELECT,
    });

    if (!student) {
      throw new NotFoundException(`Student dengan ID: ${id} tidak ditemukan`);
    }
    return student;
  }

  async update(id: string, updateStudentDto: UpdateStudentDto) {
    const { password, ...rest } = updateStudentDto;
    const data: Prisma.StudentUpdateInput = { ...rest };

    if (password) {
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    try {
      return await this.prisma.student.update({
        where: { id },
        data,
        select: SAFE_STUDENT_SELECT,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(
            `Student dengan ID: ${id} tidak ditemukan`,
          );
        }
        if (error.code === 'P2002') {
          throw new ConflictException(`Email sudah digunakan`);
        }
      }
      throw error;
    }
  }

  async remove(id: string) {
    try {
      await this.prisma.student.delete({
        where: { id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`Student dengan ID ${id} tidak ditemukan`);
      }
    }
  }
}
