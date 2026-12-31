import { expect, it } from '@jest/globals'
import { position } from '../../src/entities/ordering'

it('rejects overflow before moving any siblings', async () => {
	let shifted = false
	await expect(position(0, undefined, async () => 2147483646, async () => shifted = true))
		.rejects.toMatchObject({ status: 409 })
	expect(shifted).toBe(false)
})
