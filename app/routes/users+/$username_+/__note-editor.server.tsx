import { parseWithZod } from '@conform-to/zod'
import { parseFormData } from '@mjackson/form-data-parser'
import { createId as cuid } from '@paralleldrive/cuid2'
import { data, redirect, type ActionFunctionArgs } from 'react-router'
import { z } from 'zod'
import { requireUserId } from '#app/utils/auth.server.ts'
import { db } from '#app/utils/db.server.ts'
import { uploadNoteImage } from '#app/utils/storage.server.ts'
import {
	MAX_UPLOAD_SIZE,
	NoteEditorSchema,
	type ImageFieldset,
} from './__note-editor'
import { and, eq } from 'drizzle-orm'
import { note as noteSchema, noteImage as noteImageSchema } from '#drizzle/schema'
import { sql } from 'drizzle-orm'

function imageHasFile(
	image: ImageFieldset,
): image is ImageFieldset & { file: NonNullable<ImageFieldset['file']> } {
	return Boolean(image.file?.size && image.file?.size > 0)
}

function imageHasId(
	image: ImageFieldset,
): image is ImageFieldset & { id: string } {
	return Boolean(image.id)
}

export async function action({ request }: ActionFunctionArgs) {
	const userId = await requireUserId(request)

	const formData = await parseFormData(request, {
		maxFileSize: MAX_UPLOAD_SIZE,
	})

	const submission = await parseWithZod(formData, {
		schema: NoteEditorSchema.superRefine(async (data, ctx) => {
			if (!data.id) return

			const note = await db.query.note.findFirst({
				columns: { id: true },
				where: and(
					eq(noteSchema.id, data.id),
					eq(noteSchema.ownerId, userId)
				)

			})
			if (!note) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					message: 'Note not found',
				})
			}
		}).transform(async ({ images = [], ...data }) => {
			const noteId = data.id ?? cuid()
			return {
				...data,
				id: noteId,
				imageUpdates: await Promise.all(
					images.filter(imageHasId).map(async (i) => {
						if (imageHasFile(i)) {
							return {
								id: i.id,
								altText: i.altText,
								objectKey: await uploadNoteImage(userId, noteId, i.file),
							}
						} else {
							return {
								id: i.id,
								altText: i.altText,
							}
						}
					}),
				),
				newImages: await Promise.all(
					images
						.filter(imageHasFile)
						.filter((i) => !i.id)
						.map(async (image) => {
							return {
								altText: image.altText,
								objectKey: await uploadNoteImage(userId, noteId, image.file),
							}
						}),
				),
			}
		}),
		async: true,
	})

	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{ status: submission.status === 'error' ? 400 : 200 },
		)
	}

	const {
		id: noteId,
		title,
		content,
		imageUpdates = [],
		newImages = [],
	} = submission.value

	const updatedNote = await db.transaction(async (tx) => {
		// Upsert the note
		await tx
			.insert(noteSchema)
			.values({
				id: noteId,
				ownerId: userId,
				title,
				content,
			})
			.onConflictDoUpdate({
				target: noteSchema.id,
				set: {
					title,
					content,
				},
			})

		// Handle image updates
		if (imageUpdates.length > 0 || newImages.length > 0) {
			// Delete images that are not in the updates
			if (imageUpdates.length > 0) {
				await tx
					.delete(noteImageSchema)
					.where(
						and(
							eq(noteImageSchema.noteId, noteId),
							sql`id NOT IN (${imageUpdates.map(i => i.id)})`
						)
					)
			}

			// Update existing images
			for (const update of imageUpdates) {
				await tx
					.update(noteImageSchema)
					.set({
						altText: update.altText,
						objectKey: update.objectKey,
						id: update.objectKey ? cuid() : update.id,
					})
					.where(eq(noteImageSchema.id, update.id))
			}

			// Create new images
			if (newImages.length > 0) {
				await tx
					.insert(noteImageSchema)
					.values(
						newImages.map(image => ({
							...image,
							noteId,
							id: cuid(),
						}))
				)
			}
		}

		// Return the updated note with owner info
		return await tx.query.note.findFirst({
			where: eq(noteSchema.id, noteId),
			columns: { id: true },
			with: {
				owner: {
					columns: { username: true },
				},
			},
		})
	})

	if (!updatedNote) {
		throw new Error('Failed to create or update note')
	}

	return redirect(
		`/users/${updatedNote.owner.username}/notes/${updatedNote.id}`,
	)
}
