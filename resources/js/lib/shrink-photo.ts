/**
 * Phone photos are several megabytes and carry the place they were taken.
 * Redrawing one at a readable size makes it small and drops that data.
 */
export async function shrinkPhoto(file: File): Promise<File> {
    if (!file.type.startsWith('image/')) {
        return file;
    }

    try {
        const picture = await createImageBitmap(file);
        const scale = Math.min(
            1,
            1800 / Math.max(picture.width, picture.height),
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(picture.width * scale);
        canvas.height = Math.round(picture.height * scale);
        const pen = canvas.getContext('2d');

        if (!pen) {
            return file;
        }

        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, canvas.width, canvas.height);
        pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', 0.82),
        );

        return blob
            ? new File([blob], 'bill.jpg', { type: 'image/jpeg' })
            : file;
    } catch {
        // The browser cannot read this picture; the server will say if it is not allowed.
        return file;
    }
}
