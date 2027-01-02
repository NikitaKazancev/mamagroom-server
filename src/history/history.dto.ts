import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator'

export class HistoryFilter {
	@IsOptional() @IsIn(['breed', 'price', 'constant', 'procedure', 'user', 'background', 'purge', 'retention'])
	entity?: string
	@IsOptional() @IsIn(['create', 'update', 'mark', 'restore', 'delete', 'purge', 'cleanup'])
	action?: string
	@IsOptional() @IsString() @MaxLength(200) actor?: string
	@IsOptional() @IsString() @MaxLength(200) q?: string
	@IsOptional() @IsString() @MaxLength(300) objectId?: string
	@IsOptional() @Matches(/^[1-9]\d{0,17}$/) cursor?: string
	@IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) from?: string
	@IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) to?: string
}

export class Cleanup {
	@IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
	declare before: string
	@IsInt() @Min(1) declare count: number
}
