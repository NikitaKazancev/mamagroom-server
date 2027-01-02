import { Body, Controller, Delete, Get, Header, Query } from '@nestjs/common'
import { Role } from '@prisma/client'
import { Auth } from '../auth/decorators/auth.decorator'
import { Cleanup, HistoryFilter } from './history.dto'
import { HistoryService } from './history.service'

@Controller('history')
export class HistoryController {
	constructor(private readonly history: HistoryService) {}

	@Get()
	@Auth(Role.historyGet)
	@Header('Cache-Control', 'private, no-store')
	list(@Query() filter: HistoryFilter) {
		return this.history.list(filter)
	}

	@Get('cleanup')
	@Auth(Role.historyDelete)
	@Header('Cache-Control', 'private, no-store')
	preview() {
		return this.history.preview()
	}

	@Delete('cleanup')
	@Auth(Role.historyDelete)
	cleanup(@Body() request: Cleanup) {
		return this.history.cleanup(request)
	}
}
