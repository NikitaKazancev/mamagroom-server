import { CatalogRecovery, Restore } from '../revision'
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
import { HeaderNavbarLinkDto } from './header-navbar-link.dto'
import { HeaderNavbarLinkService } from './header-navbar-link.service'

@Controller('header-navbar-links')
export class HeaderNavbarLinkController {
	constructor(private readonly recovery: CatalogRecovery, private readonly service: HeaderNavbarLinkService) {}

	@Get()
	@UseGuards(CatalogGuard)
	findMany(
		@Query() filter: FindManyFilter,
		@CanViewDeleted([Role.headerNavbarLinkPut, Role.headerNavbarLinkDelete])
		editor: boolean
	) {
		return this.service.findMany(visibleFilter(filter, editor))
	}

	@Get(':id')
	@UseGuards(CatalogGuard)
	async findById(
		@Param('id') id: string,
		@CanViewDeleted([Role.headerNavbarLinkPut, Role.headerNavbarLinkDelete])
		editor: boolean
	) {
		return visibleRecord(await this.service.findById(id, editor), editor)
	}

	@Post()
	@Auth(Role.headerNavbarLinkPost)
	create(@Body() data: HeaderNavbarLinkDto) {
		return this.service.create(data)
	}

	@Put(':id')
	@Auth(Role.headerNavbarLinkPut)
	change(@Param('id') id: string, @Body() data: HeaderNavbarLinkDto) {
		return this.service.change(id, data)
	}

	@Put(':id/restore')
	@Auth(Role.headerNavbarLinkPut)
	restore(@Param('id') id: string, @Body() dto: Restore) {
		return this.recovery.restore('headerNavbarLink', id, dto)
	}

	@Delete(':id')
	@Auth(Role.headerNavbarLinkDelete)
	async delete(@Param('id') id: string) {
		return this.service.delete(id)
	}
}
