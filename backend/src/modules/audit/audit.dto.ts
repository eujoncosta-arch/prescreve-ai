import {
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TipoAuditoria } from '@prisma/client';

export class CadeiaQueryDto {
  /** Ausente = eventos sem usuário (ex.: login com e-mail desconhecido). */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  usuario_id?: string;
}

export class ExportarAuditoriaQueryDto {
  @IsString()
  @MaxLength(100)
  usuario_id: string;

  @IsOptional()
  @IsIn(['json', 'csv'])
  formato?: 'json' | 'csv';
}

export class FiltrosAuditoriaQueryDto extends CadeiaQueryDto {
  @IsOptional()
  @IsEnum(TipoAuditoria)
  tipo?: TipoAuditoria;

  /** Ex.: "consulta:<id>" — responde "quem abriu esta consulta?". */
  @IsOptional()
  @IsString()
  @MaxLength(150)
  recurso?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  de?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  ate?: Date;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limite?: number;
}
