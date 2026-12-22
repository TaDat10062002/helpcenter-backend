import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class UserPasswordDto {
  @ApiProperty({
    description:
      'Mật khẩu từ 12 đến 128 ký tự, có chữ thường, chữ hoa và ký tự đặc biệt.',
    example: 'New-strong-password',
    minLength: 12,
    maxLength: 128,
    format: 'password',
    writeOnly: true,
  })
  @IsString()
  @Length(12, 128, { message: 'Mật khẩu phải từ 12 đến 128 ký tự.' })
  @Matches(/[a-z]/, { message: 'Mật khẩu phải có chữ thường.' })
  @Matches(/[A-Z]/, { message: 'Mật khẩu phải có chữ hoa.' })
  @Matches(/[^A-Za-z0-9]/, { message: 'Mật khẩu phải có ký tự đặc biệt.' })
  newPassword: string;
}
