import {
	generateAuthenticationOptions,
	verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import { getSessionExpirationDate } from '#app/utils/auth.server.ts'
import { db } from '#app/utils/db.server.ts'
import { eq } from 'drizzle-orm'
import { passkey as passkeySchema, session as sessionSchema } from '#drizzle/schema'
import { handleNewSession } from '../login.server.ts'
import { type Route } from './+types/authentication.ts'
import {
	PasskeyLoginBodySchema,
	getWebAuthnConfig,
	passkeyCookie,
} from './utils.server.ts'

export async function loader({ request }: Route.LoaderArgs) {
	const config = getWebAuthnConfig(request)
	const options = await generateAuthenticationOptions({
		rpID: config.rpID,
		userVerification: 'preferred',
	})

	const cookieHeader = await passkeyCookie.serialize({
		challenge: options.challenge,
	})

	return Response.json({ options }, { headers: { 'Set-Cookie': cookieHeader } })
}

export async function action({ request }: Route.ActionArgs) {
	const cookieHeader = request.headers.get('Cookie')
	const cookie = await passkeyCookie.parse(cookieHeader)
	const deletePasskeyCookie = await passkeyCookie.serialize('', { maxAge: 0 })
	try {
		if (!cookie?.challenge) {
			throw new Error('Authentication challenge not found')
		}

		const body = await request.json()
		const result = PasskeyLoginBodySchema.safeParse(body)
		if (!result.success) {
			throw new Error('Invalid authentication response')
		}
		const { authResponse, remember, redirectTo } = result.data

		const passkey = await db.query.passkey.findFirst({
			where: eq(passkeySchema.id, authResponse.id),
			with: { user: true },
		})
		if (!passkey) {
			throw new Error('Passkey not found')
		}

		const config = getWebAuthnConfig(request)

		const verification = await verifyAuthenticationResponse({
			response: authResponse,
			expectedChallenge: cookie.challenge,
			expectedOrigin: config.origin,
			expectedRPID: config.rpID,
			credential: {
				id: authResponse.id,
				publicKey: passkey.publicKey,
				counter: Number(passkey.counter),
			},
		})

		if (!verification.verified) {
			throw new Error('Authentication verification failed')
		}

		// Update the authenticator's counter in the DB to the newest count
		await db.update(passkeySchema)
			.set({ counter: BigInt(verification.authenticationInfo.newCounter) })
			.where(eq(passkeySchema.id, passkey.id))

		const session = db.insert(sessionSchema)
			.values({
				expirationDate: getSessionExpirationDate(),
				userId: passkey.userId,
			})
			.returning({ id: sessionSchema.id, expirationDate: sessionSchema.expirationDate, userId: sessionSchema.userId })
			.get()

		const response = await handleNewSession(
			{
				request,
				session,
				remember,
				redirectTo: redirectTo ?? undefined,
			},
			{ headers: { 'Set-Cookie': deletePasskeyCookie } },
		)

		return Response.json(
			{
				status: 'success',
				location: response.headers.get('Location'),
			},
			{ headers: response.headers },
		)
	} catch (error) {
		if (error instanceof Response) throw error

		return Response.json(
			{
				status: 'error',
				error: error instanceof Error ? error.message : 'Verification failed',
			} as const,
			{ status: 400, headers: { 'Set-Cookie': deletePasskeyCookie } },
		)
	}
}
