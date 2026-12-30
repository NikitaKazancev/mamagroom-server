import { Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import {
	ConstantDimensionsDto,
	ConstantDto,
	ConstantFilterDto,
} from './constant.dto'
@Injectable()
export class ConstantRepository {
	constructor(private readonly db: PrismaService) {}

	// A stale read after editing would repopulate the Next.js cache for 30 minutes.
	findMany(where: ConstantFilterDto) {
		return this.db.constant.findMany({
			where,
			orderBy: [{ language: 'asc' }, { type: 'asc' }, { name: 'asc' }],
		})
	}
	create(data: ConstantDto) {
		return this.db.constant.create({ data })
	}
	change({ value, ...key }: ConstantDto) {
		return this.db.constant.update({
			where: { language_type_name: key },
			data: { value },
		})
	}
	delete(key: ConstantDimensionsDto) {
		return this.db.constant.delete({ where: { language_type_name: key } })
	}
}
