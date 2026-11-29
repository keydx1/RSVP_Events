import { nameTokens } from './validators';

/**
 * Image-content checks for organizer registration.
 *
 * Tesseract OCR is imported dynamically and runs in the browser, so the
 * government ID and the GCash receipt are read on the device — the pictures
 * are never sent to a third party for text extraction. These checks decide
 * whether the picture is the document the form claims it is; the server still
 * owns file type/size and GCash reference uniqueness.
 */

export type ImageVerification = { ok: true; text: string } | { ok: false; error: string };

/** Words printed on Philippine government IDs (matched after compacting). */
const PHILIPPINE_ID_MARKERS = [
  'republic of the philippines',
  'philippine identification',
  'philippine passport',
  'philsys',
  'national id',
  'umid',
  'unified multi purpose id',
  'driver s license',
  'drivers license',
  'land transportation office',
  'professional regulation commission',
  'prc id',
  'social security',
  'sss',
  'gsis',
  'philhealth',
  'pag ibig',
  'postal id',
  'voter',
  'comelec',
  'senior citizen',
  'tin id',
  'department of foreign affairs',
  'civil registrar',
].map((marker) => compact(marker));

function compact(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/** OCR the uploaded picture. Throws when the engine cannot start/read it. */
async function readImageText(file: File): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');

  try {
    const { data } = await worker.recognize(file);
    return data.text ?? '';
  } finally {
    await worker.terminate();
  }
}

/**
 * A valid government ID must be readable, carry Philippine ID wording and
 * show the applicant's name. Anything else is rejected before the account and
 * application are created.
 */
export async function verifyGovernmentId(
  file: File,
  fullName: string,
): Promise<ImageVerification> {
  const text = await readImageText(file);
  const flat = text.replace(/\s+/g, ' ').trim().toLowerCase();
  const haystack = compact(text);

  if (flat.length < 40) {
    return {
      ok: false,
      error:
        'We could not read this image. Upload a clear, uncropped photo of your government ID with no blur or glare.',
    };
  }

  if (!PHILIPPINE_ID_MARKERS.some((marker) => haystack.includes(marker))) {
    return {
      ok: false,
      error:
        'This does not look like a Philippine government ID. Upload one valid ID such as PhilSys, driver’s license, passport, UMID, PRC or voter’s ID.',
    };
  }

  const tokens = nameTokens(fullName).filter((token) => token.length >= 3);

  if (tokens.length > 0 && !tokens.some((token) => haystack.includes(token))) {
    return {
      ok: false,
      error:
        'We could not find your name on this ID. Upload the government ID that matches the name you entered.',
    };
  }

  return { ok: true, text };
}

/**
 * A GCash receipt must say GCash, show a completed transaction, contain the
 * reference number exactly as entered and show the exact amount due. A Maya or
 * bank receipt, a made-up reference or a mismatched amount is rejected.
 */
export async function verifyGcashReceipt(
  file: File,
  options: { reference: string; amountCentavos: number },
): Promise<ImageVerification> {
  const text = await readImageText(file);
  const flat = text.replace(/\s+/g, ' ').trim().toLowerCase();
  const amount = (options.amountCentavos / 100).toFixed(2);

  if (!flat.includes('gcash')) {
    return {
      ok: false,
      error:
        'This does not look like a GCash receipt. Upload the screenshot from the GCash app — Maya, bank-transfer and QR Ph receipts are not accepted.',
    };
  }

  if (
    !/(ref(?:erence)?\.? ?no|send money|express send|total amount|amount sent|completed|successful)/.test(
      flat,
    )
  ) {
    return {
      ok: false,
      error:
        'This screenshot does not show a completed GCash transaction. Upload the receipt with the reference number, amount and Completed status.',
    };
  }

  const reference = options.reference.replace(/\D+/g, '');
  const digits = text.replace(/\D+/g, '');

  if (reference.length < 13 || !digits.includes(reference)) {
    return {
      ok: false,
      error:
        'The reference number you entered does not match the screenshot. Copy the “Ref No.” printed on the GCash receipt.',
    };
  }

  // The amount must stand on its own: the lookbehind keeps ₱200.00 from
  // matching inside ₱1,200.00, and the word boundary keeps it out of ₱2,000.00.
  const amountPattern = new RegExp(
    `(?<![\\d,])(?:php|p|₱)?\\s*${amount.replace('.', '\\.')}\\b`,
    'i',
  );

  if (!amountPattern.test(text)) {
    return {
      ok: false,
      error: `The receipt does not show the exact ₱${amount} payment. Pay the exact amount and upload that GCash receipt.`,
    };
  }

  return { ok: true, text };
}
