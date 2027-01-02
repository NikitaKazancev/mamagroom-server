import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { Prisma, PrismaClient } from '@prisma/client'
import { currentActor } from './history/actor'
import { readFileSync } from 'node:fs'
import { checkServerIdentity } from 'node:tls'

function adapter(connectionString: string | undefined) {
	if (!connectionString) throw new Error('Missing PostgreSQL URL')
	const caFile = process.env.PG_TLS_CA_FILE
	const serverName = process.env.PG_TLS_SERVER_NAME
	if (caFile && new URL(connectionString).searchParams.has('sslmode')) {
		throw new Error('Configure TLS either through PG_TLS_CA_FILE or sslmode')
	}
	return new PrismaPg({
		connectionString,
		// adapter-pg serializes Date in UTC without an offset. Keep timestamptz reads,
		// date filters and the retention boundary in that same zone on every connection.
		options: '-c timezone=UTC',
		connectionTimeoutMillis: 5000,
		ssl: caFile ? {
			rejectUnauthorized: true,
			// Kubernetes updates the mounted bundle when Spilo renews a certificate.
			get ca() { return readFileSync(caFile, 'utf8') },
			checkServerIdentity: (host, certificate) =>
				checkServerIdentity(serverName || host, certificate),
		} : undefined,
	})
}

const transactionOptions = {
	maxWait: 5000,
	timeout: 10000,
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
	// set_config(..., true) expires at commit/rollback, including on a pooled connection.
	write<T>(
		run: (tx: Prisma.TransactionClient) => Promise<T>,
		options?: { isolationLevel?: Prisma.TransactionIsolationLevel }
	) {
		const actor = currentActor() ?? { source: 'registration' }
		return this.$transaction(async tx => {
			await tx.$queryRaw`SELECT set_config('mamagroom.actor', ${JSON.stringify(actor)}, true)`
			return run(tx)
		}, options)
	}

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

// vps.sh instantiates this export directly before migrations. Keep it out of the API pool.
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
