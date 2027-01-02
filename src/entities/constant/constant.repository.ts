import { BadRequestException, Injectable } from '@nestjs/common'
import { PrismaService } from 'src/prisma.service'
import { checked, createFields } from '../revision'
import { ConstantDimensionsDto, ConstantDto, ConstantFilterDto } from './constant.dto'

@Injectable()
export class ConstantRepository {
	constructor(private readonly db: PrismaService) {}

	async findMany({ language, ...where }: ConstantFilterDto) {
		const rows = await this.db.constant.findMany({
			where,
			orderBy: [{ type: 'asc' }, { name: 'asc' }],
		})
		if (!language) return rows
		return rows.map(({ valueEn, ...row }) => ({
			...row, language, value: language === 'en' ? valueEn ?? row.value : row.value,
		}))
	}

	create(dto: ConstantDto) {
		return this.db.write(tx => tx.constant.create({ data: createFields(dto) }))
	}

	change({ type, name, value, valueEn, expectedUpdatedAt }: ConstantDto) {
		if (!expectedUpdatedAt) throw new BadRequestException('Version required')
		const updatedAt = new Date(expectedUpdatedAt)
		return checked(expectedUpdatedAt, this.db.write(tx => tx.constant.update({
			where: { type_name: { type, name }, updatedAt },
			data: { value, valueEn, updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) },
		})))
	}

	delete({ type, name, expectedUpdatedAt }: ConstantDimensionsDto) {
		if (!expectedUpdatedAt) throw new BadRequestException('Version required')
		return checked(expectedUpdatedAt, this.db.write(tx => tx.constant.delete({
			where: { type_name: { type, name }, updatedAt: new Date(expectedUpdatedAt) },
		})))
	}
}
