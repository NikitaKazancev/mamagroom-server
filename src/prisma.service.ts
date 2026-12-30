import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

function adapter(connectionString: string | undefined) {
	if (!connectionString) throw new Error('Missing PostgreSQL URL')
	return new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 })
}

const transactionOptions = {
	maxWait: 5000,
	timeout: 10000,
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
	constructor() {
		super({
			adapter: adapter(process.env.DATABASE_MAIN_URL),
			transactionOptions,
		})
	}

	async onModuleDestroy() {
		await this.$disconnect()
	}

	async onModuleInit() {
		await this.$connect()
	}
}

@Injectable()
export class PrismaReadService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
	constructor() {
		super({
			adapter: adapter(
				process.env.NODE_ENV === 'production'
					? process.env.DATABASE_READ_URL
					: process.env.DATABASE_MAIN_URL
			),
			transactionOptions,
		})
	}

	async onModuleDestroy() {
		await this.$disconnect()
	}

	async onModuleInit() {
		await this.$connect()
	}
}
