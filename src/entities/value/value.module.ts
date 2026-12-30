import { FileModule } from 'src/file/file.module'
import { Module } from '@nestjs/common'
import { ValueController } from './value.controller'
import { ValueRepository } from './value.repository'
import { ValueService } from './value.service'

@Module({
	controllers: [ValueController],
	providers: [ValueService, ValueRepository],
	imports: [FileModule],
	exports: [ValueService],
})
export class ValueModule {}
