import { Body, Controller, Delete, Get, Header, Query } from '@nestjs/common'
import { Auth } from '../auth/decorators/auth.decorator'
import { Cleanup, HistoryFilter } from './history.dto'
import { HistoryService } from './history.service'

@Controller('history')
export class HistoryController {
	constructor(private readonly history: HistoryService) {}

	@Get()
	@Auth()
	@Header('Cache-Control', 'private, no-store')
	list(@Query() filter: HistoryFilter) {
		return this.history.list(filter)
	}

	@Get('cleanup')
	@Auth()
	@Header('Cache-Control', 'private, no-store')
	preview() {
		return this.history.preview()
	}

	@Delete('cleanup')
	@Auth()
	cleanup(@Body() request: Cleanup) {
		return this.history.cleanup(request)
	}
}
