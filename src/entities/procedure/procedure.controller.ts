import { LocaleQuery } from 'src/utils/dtos'
import { catalogId } from '../translations'
import { CatalogRecovery, Restore, Versioned } from '../revision'
import {
	CatalogGuard,
	CanViewDeleted,
	visibleFilter,
	visibleRecord,
} from '../catalog'
import { FindManyFilter } from 'src/utils/dtos'
import {
	Body,
	UseGuards,
	Controller,
	Delete,
	Get,
	Param,
	Post,
	Put,
	Query,
} from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from 'src/auth/decorators/auth.decorator'
import { ProcedureDto } from './procedure.dto'
import { ProcedureService } from './procedure.service'

@Controller('procedures')
export class ProcedureController {
	constructor(private readonly recovery: CatalogRecovery, private readonly service: ProcedureService) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: FindManyFilter,
		@CanViewDeleted([Role.procedurePut, Role.procedureDelete])
		editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Query() query: LocaleQuery,
		@Param('id') id: string,
		@CanViewDeleted([Role.procedurePut, Role.procedureDelete])
		editor: boolean
	) {
		return visibleRecord(await this.service.findById(catalogId(id), query.language), editor)
	}

	@Post()
	@Auth(Role.procedurePost)
	create(@Body() data: ProcedureDto) {
		return this.service.create(data)
	}

	@Put(':id')
	@Auth(Role.procedurePut)
	change(@Param('id') id: string, @Body() data: ProcedureDto) {
		return this.service.change(id, data)
	}

	@Put(':id/restore')
	@Auth(Role.procedurePut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('procedure', id, dto)
	}

	@Delete(':id')
	@Auth(Role.procedureDelete)
	delete(@Param('id') id: string, @Query() query: Versioned) {
		return this.service.delete(id, query.expectedUpdatedAt)
	}
}
