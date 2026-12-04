import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CreateDatasetDto } from './dto/dataset.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('datasets')
export class DatasetsController {
  constructor(private prisma: PrismaService) {}

  @Post()
  createDataset(@Body() dto: CreateDatasetDto, @Req() req: any) {
    return this.prisma.dataset.create({
      data: {
        title: dto.title,
        studentId: req.user.id,
      },
    });
  }

  @Get(':id')
  async getDatasetById(@Param('id') id: string, @Req() req: any) {
    const dataset = await this.prisma.dataset.findUnique({
      where: { id },
    });

    if (!dataset) {
      throw new NotFoundException('Dataset tidak ditemukan');
    }

    if (dataset.studentId !== req.user.id && req.user.role !== Role.ADMIN) {
      throw new ForbiddenException('Anda bukan pemilik dataset ini');
    }

    return dataset;
  }
}
