import { FileModule } from 'src/file/file.module'
import { Module } from '@nestjs/common'
import { MainSliderController } from './main-slider.controller'
import { MainSliderRepository } from './main-slider.repository'
import { MainSliderService } from './main-slider.service'

@Module({
	controllers: [MainSliderController],
	providers: [MainSliderService, MainSliderRepository],
	imports: [FileModule],
	exports: [MainSliderService],
})
export class MainSliderModule {}
