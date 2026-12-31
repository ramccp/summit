import { gridToText, linesToGrid } from '@/lib/plan-text';
import type { PageLine } from '@/lib/plan-text';

/** The text inside a plan file. It is read in the browser and goes to no outside service. */
export async function readFile(file: File): Promise<string> {
    if (/\.xlsx$/i.test(file.name)) {
        const { default: readSheets } = await import('read-excel-file/browser');
        const sheets = await readSheets(file);

        return sheets
            .map(({ sheet, data }) => {
                const text = gridToText(
                    data.map((row) =>
                        row.map((cell) => (cell === null ? '' : String(cell))),
                    ),
                );

                // Many plans keep one sheet for each day.
                return `${sheet}\n${text}`;
            })
            .join('\n\n');
    }

    if (/\.pdf$/i.test(file.name)) {
        return readPdf(file);
    }

    if (/\.csv$/i.test(file.name)) {
        return gridToText(csv(await file.text()));
    }

    return /\.txt$/i.test(file.name) ? file.text() : '';
}

function csv(text: string): string[][] {
    return text
        .split(/\r?\n/)
        .map((line) =>
            [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(
                (cell) => cell[1]?.replaceAll('""', '"') ?? cell[2] ?? '',
            ),
        );
}

async function readPdf(file: File): Promise<string> {
    // The legacy build also runs on phones that are a few years old.
    const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const { default: worker } =
        await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
    pdf.GlobalWorkerOptions.workerSrc = worker;
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    const document = await task.promise;
    const lines: PageLine[] = [];

    for (let n = 1; n <= Math.min(document.numPages, 20); n++) {
        const page = await document.getPage(n);
        const { items } = await page.getTextContent();
        const words = items
            .flatMap((item) =>
                'str' in item && item.str.trim()
                    ? [
                          {
                              text: item.str,
                              x: item.transform[4] as number,
                              y: item.transform[5] as number,
                              end: (item.transform[4] as number) + item.width,
                              high: item.height || 10,
                          },
                      ]
                    : [],
            )
            .sort((a, b) => b.y - a.y || a.x - b.x);
        let line: typeof words = [];
        const finish = () => {
            const cells: PageLine['cells'] = [];
            let end = -Infinity;
            line.sort((a, b) => a.x - b.x).forEach((word) => {
                // A wide gap is the next column.
                if (word.x - end > word.high * 1.2) {
                    cells.push({ text: word.text, x: word.x, end: word.end });
                } else {
                    const cell = cells[cells.length - 1];
                    cell.text +=
                        (word.x - end > word.high * 0.15 ? ' ' : '') +
                        word.text;
                    cell.end = word.end;
                }

                end = word.end;
            });

            if (cells.length) {
                lines.push({ y: line[0].y, high: line[0].high, cells });
            }

            line = [];
        };

        for (const word of words) {
            if (line.length && line[0].y - word.y > word.high * 0.5) {
                finish();
            }

            line.push(word);
        }

        finish();
    }

    await task.destroy();

    return gridToText(linesToGrid(lines));
}
