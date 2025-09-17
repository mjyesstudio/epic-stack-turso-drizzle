import { invariant } from '@epic-web/invariant'
import { data, redirect } from 'react-router'
import { db } from '#app/utils/db.server.ts'
import { verifySessionStorage } from '#app/utils/verification.server.ts'
import { resetPasswordUserIdSessionKey } from './reset-password.tsx'
import { type VerifyFunctionArgs } from './verify.server.ts'
import { eq, or } from 'drizzle-orm'
import { user as userSchema} from '#drizzle/schema/user.ts'

export async function handleVerification({ submission }: VerifyFunctionArgs) {
	invariant(
		submission.status === 'success',
		'Submission should be successful by now',
	)
	const target = submission.value.target
	const user = await db.query.user.findFirst({
		where: or(
			eq(userSchema?.email, target),
			eq(userSchema?.username, target),
		),
		columns: { email: true, username: true, id: true },
	})
	// we don't want to say the user is not found if the email is not found
	// because that would allow an attacker to check if an email is registered
	if (!user) {
		return data(
			{ result: submission.reply({ fieldErrors: { code: ['Invalid code'] } }) },
			{ status: 400 },
		)
	}

	const verifySession = await verifySessionStorage.getSession()
	verifySession.set(resetPasswordUserIdSessionKey, user.id)
	return redirect('/reset-password', {
		headers: {
			'set-cookie': await verifySessionStorage.commitSession(verifySession),
		},
	})
}
