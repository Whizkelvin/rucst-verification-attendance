// Shared CSV parsing, input normalization, and export helpers.
import Papa from 'papaparse'

export function parseCsvFile(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim().toLowerCase(),
      complete: ({ data, errors, meta }) => {
        if (errors.length) {
          reject(new Error(errors.map((item) => `Row ${item.row + 2}: ${item.message}`).join('; ')))
          return
        }
        resolve({ rows: data, headers: meta.fields || [] })
      },
      error: reject,
    })
  })
}

export function downloadCsv(filename, rows, columns) {
  const csv = Papa.unparse(rows, { columns, quotes: true, newline: '\r\n' })
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const cleanCell = (value) => String(value ?? '').trim()
export const matchKey = (...values) => values.map((value) => cleanCell(value).toLocaleLowerCase()).join('\u0000')
