// Pesan galat dari database memuat isi kuerinya, misalnya catatan pelapor atau
// alamat email, jadi yang ditulis ke log hanya jenis dan kodenya.
export function logError(context: string, error: unknown) {
  const source = error instanceof Error && error.cause ? error.cause : error;
  const { name, code } = source as { name?: string; code?: string };
  console.error(`${context}:`, name, code ?? "");
}
