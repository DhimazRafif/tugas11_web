import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.student.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email sudah terdaftar');

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const student = await this.prisma.student.create({
      data: {
        name: dto.name,
        email: dto.email,
        major: dto.major,
        passwordHash,
      },
    });

    const { passwordHash: _, refreshTokenHash: __, ...result } = student;
    return result;
  }

  async login(dto: LoginDto) {
    const student = await this.prisma.student.findUnique({
      where: { email: dto.email },
    });
    if (!student) throw new UnauthorizedException('Email atau password salah');

    const isMatch = await bcrypt.compare(dto.password, student.passwordHash);
    if (!isMatch) throw new UnauthorizedException('Email atau password salah');

    const tokens = await this.generateTokens(
      student.id,
      student.email,
      student.role,
    );
    await this.updateRefreshTokenHash(student.id, tokens.refreshToken);

    return tokens;
  }

  async refreshTokens(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token tidak ditemukan');
    }

    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });

      const student = await this.prisma.student.findUnique({
        where: { id: payload.sub },
      });

      if (!student || !student.refreshTokenHash) {
        throw new ForbiddenException('Akses ditolak');
      }

      const isTokenValid = await bcrypt.compare(
        refreshToken,
        student.refreshTokenHash,
      );
      if (!isTokenValid) {
        await this.prisma.student.update({
          where: { id: student.id },
          data: { refreshTokenHash: null },
        });
        throw new ForbiddenException('Token tidak valid atau sudah dipakai');
      }

      const tokens = await this.generateTokens(
        student.id,
        student.email,
        student.role,
      );
      await this.updateRefreshTokenHash(student.id, tokens.refreshToken);

      return tokens;
    } catch {
      throw new ForbiddenException(
        'Refresh token tidak valid atau kedaluwarsa',
      );
    }
  }

  async logout(studentId: string) {
    await this.prisma.student.updateMany({
      where: { id: studentId, refreshTokenHash: { not: null } },
      data: { refreshTokenHash: null },
    });
  }

  private async generateTokens(userId: string, email: string, role: string) {
    const payload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: '15m',
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async updateRefreshTokenHash(
    studentId: string,
    refreshToken: string,
  ) {
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.student.update({
      where: { id: studentId },
      data: { refreshTokenHash: hash },
    });
  }
}
